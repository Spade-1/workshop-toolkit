// How a language model works (DRAFT): a standalone lesson page, lessons/language-model.html.
(function () {
  'use strict';
  // replace(), so the phone's back button returns to the home screen and not to this redirect
  function llm() { location.replace(new URL('lessons/language-model.html', document.baseURI).href); }
  WT.section('llm', { name: 'How AI chatbots work', desc: 'DRAFT – language models step by step, with animations' }, llm);
})();
