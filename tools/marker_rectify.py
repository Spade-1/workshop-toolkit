#!/usr/bin/env python3
"""
marker_rectify.py - detect printed fiducial markers in a drone/phone photo and
correct perspective so the image is a true top-down view in millimetres.

Needs: pip install opencv-contrib-python numpy      (OpenCV 4.7 or newer)

Typical use
  python marker_rectify.py car.jpg --layout layout.json --out car_top.png --px-per-mm 1.0
  python marker_rectify.py car.jpg --detect-only --dict "AprilTag 36h11"

layout.json comes from the Car layout tab of the generator page:
  {"dict": "AprilTag 36h11", "tag_mm": 120,
   "planes": {"ground": {"z_mm": 0, "markers": {"0": [0, 0], "1": [2600, 0], ...}}}}
Marker coordinates are CENTRE positions in mm on that plane, x right, y down.
Only centres are used, so the markers may be rotated any way on the ground.

Limits
  * One homography is exact for ONE flat plane. Anything standing off that plane
    (car roof, bonnet) is magnified by H/(H-h) for a camera at height H, so
    rectify using markers that sit on the same plane as the thing you trace.
  * Lens distortion is not removed. Pass --camera calib.npz (arrays K, dist,
    e.g. from a ChArUco calibration) to undistort first.
"""
import argparse, json, sys
import numpy as np
import cv2

DICTS = {
    "AprilTag 36h11": "DICT_APRILTAG_36h11",
    "AprilTag 25h9": "DICT_APRILTAG_25h9",
    "AprilTag 16h5": "DICT_APRILTAG_16h5",
    "ArUco 4x4_50": "DICT_4X4_50",
    "ArUco 5x5_50": "DICT_5X5_50",
    "ArUco 6x6_50": "DICT_6X6_50",
}
CELLS = {"AprilTag 36h11": 8, "AprilTag 25h9": 7, "AprilTag 16h5": 6,
         "ArUco 4x4_50": 6, "ArUco 5x5_50": 7, "ArUco 6x6_50": 8}


def make_detector(dict_name):
    d = cv2.aruco.getPredefinedDictionary(getattr(cv2.aruco, DICTS[dict_name]))
    p = cv2.aruco.DetectorParameters()
    p.cornerRefinementMethod = cv2.aruco.CORNER_REFINE_SUBPIX
    return cv2.aruco.ArucoDetector(d, p)


def detect(img, dict_name):
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if img.ndim == 3 else img
    corners, ids, _ = make_detector(dict_name).detectMarkers(gray)
    found = {}
    if ids is None:
        return found
    for c, i in zip(corners, np.ravel(ids)):
        found[int(i)] = np.asarray(c, np.float64).reshape(4, 2)
    return found


def side_px(c):
    return float(np.mean([np.linalg.norm(c[k] - c[(k + 1) % 4]) for k in range(4)]))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("image")
    ap.add_argument("--layout", help="layout.json from the generator page")
    ap.add_argument("--dict", help="marker dictionary (overrides layout.json)")
    ap.add_argument("--plane", default="ground", help="plane name in layout.json (default ground)")
    ap.add_argument("--px-per-mm", type=float, default=1.0, help="output scale (default 1.0)")
    ap.add_argument("--margin-mm", type=float, default=300.0, help="border around the markers")
    ap.add_argument("--out", default="rectified.png")
    ap.add_argument("--camera", help=".npz with K and dist to undistort first")
    ap.add_argument("--pair", action="append", default=[],
                    help="a,b,mm : two marker ids a fixed printed distance apart (centre to centre); "
                         "reports the measured distance after rectifying. Repeatable.")
    ap.add_argument("--detect-only", action="store_true")
    a = ap.parse_args()

    img = cv2.imread(a.image)
    if img is None:
        sys.exit("cannot read " + a.image)
    if a.camera:
        cal = np.load(a.camera)
        img = cv2.undistort(img, cal["K"], cal["dist"])

    layout = json.load(open(a.layout)) if a.layout else {}
    dict_name = a.dict or layout.get("dict")
    if dict_name not in DICTS:
        sys.exit("give --dict or a layout.json. Choices: " + ", ".join(DICTS))
    found = detect(img, dict_name)
    cells = CELLS[dict_name]

    print(f"{len(found)} marker(s) found with {dict_name}")
    for i in sorted(found):
        s = side_px(found[i])
        print(f"  id {i:>4}  side {s:7.1f} px   {s / cells:5.2f} px per cell"
              + ("   <-- below 3: unreliable" if s / cells < 3 else ""))
    if a.detect_only:
        return
    if not layout:
        sys.exit("--layout is required to rectify")

    plane = layout["planes"][a.plane]
    world = {int(k): np.array(v, np.float64) for k, v in plane["markers"].items()}
    ids = sorted(set(found) & set(world))
    if len(ids) < 4:
        sys.exit(f"need at least 4 markers on plane '{a.plane}', matched {len(ids)}: {ids}")
    src = np.array([found[i].mean(axis=0) for i in ids])
    dst = np.array([world[i] for i in ids])

    H, mask = cv2.findHomography(src, dst, cv2.RANSAC, 3.0)  # image px -> mm
    if H is None:
        sys.exit("homography failed (markers collinear?)")
    used = [i for i, m in zip(ids, mask.ravel()) if m]
    print(f"homography from {len(used)} of {len(ids)} markers (ids {used})")

    def project(Hm, pts):
        p = cv2.perspectiveTransform(pts.reshape(-1, 1, 2), Hm)
        return p.reshape(-1, 2)

    err = np.linalg.norm(project(H, src) - dst, axis=1)
    print(f"fit residual: mean {err.mean():.2f} mm, max {err.max():.2f} mm")
    if len(ids) >= 5:  # leave-one-out gives an honest accuracy figure
        loo = []
        for k in range(len(ids)):
            keep = [j for j in range(len(ids)) if j != k]
            Hk, _ = cv2.findHomography(src[keep], dst[keep], 0)
            if Hk is not None:
                loo.append(np.linalg.norm(project(Hk, src[k:k + 1])[0] - dst[k]))
        if loo:
            print(f"leave-one-out error: mean {np.mean(loo):.2f} mm, max {np.max(loo):.2f} mm  (use this as your accuracy)")

    for spec in a.pair:
        try:
            ia, ib, mm = spec.split(","); ia, ib, mm = int(ia), int(ib), float(mm)
            pa, pb = project(H, found[ia].mean(axis=0, keepdims=True))[0], project(H, found[ib].mean(axis=0, keepdims=True))[0]
            d = float(np.linalg.norm(pa - pb))
            print(f"pair {ia}-{ib}: measured {d:.1f} mm, printed {mm:.1f} mm, error {d - mm:+.2f} mm ({(d - mm) / mm * 100:+.2f}%)")
        except (KeyError, ValueError):
            print(f"pair '{spec}': need ids a,b found in the photo and a distance in mm")

    allw = np.array(list(world.values()))
    lo = allw.min(axis=0) - a.margin_mm
    hi = allw.max(axis=0) + a.margin_mm
    s = a.px_per_mm
    T = np.array([[s, 0, -lo[0] * s], [0, s, -lo[1] * s], [0, 0, 1]])
    size = (int(np.ceil((hi[0] - lo[0]) * s)), int(np.ceil((hi[1] - lo[1]) * s)))
    out = cv2.warpPerspective(img, T @ H, size, flags=cv2.INTER_LANCZOS4)
    cv2.imwrite(a.out, out)
    json.dump({"px_per_mm": s, "origin_mm": lo.tolist(), "image_to_mm": H.tolist(),
               "plane": a.plane, "z_mm": plane.get("z_mm", 0)},
              open(a.out.rsplit(".", 1)[0] + "_transform.json", "w"), indent=1)
    print(f"wrote {a.out} ({size[0]}x{size[1]} px at {s} px/mm). Pixel (u,v) = ((x{-lo[0]:+.0f})*{s}, (y{-lo[1]:+.0f})*{s}) for x,y in mm")


if __name__ == "__main__":
    main()
