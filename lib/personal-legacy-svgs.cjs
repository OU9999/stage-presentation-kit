'use strict';

// Fixed bytes already displayed by the published personal decks when editable scenes were added.
// The deck key prevents a different deck from inheriting an exception by reusing a filename.
const communityReport = '765aa82ffcf333bf837ec0c89e2267ad150235916b73edcc0669c723249d6d8c';
const PERSONAL_LEGACY_SVGS = {
  'talks/community-exhibit/slides.md': {
    '../../assets/examples/poster.stage.svg': '675c8d5457380f1732eff4ae32d59c5a624f33662e359f9b73d87d7685131ad1',
    '../../assets/examples/report.stage.svg': communityReport,
    '../../assets/stage/shape-study.stage.svg': '47582c08f1cb8f69e1d7623e1dca4ffcd0c9a5d9d1723f5c144dd395212d6779',
    'icons/ask.stage.svg': '660379ef0f2eb7d986bdc8abb804534ba699fb79ea4788f8c384bbb4eaf656ba',
    'icons/leave-note.stage.svg': '5404010b59aefeb1c011d4478c6b10c76a058e07be79cc6da849761f2df65ad2',
    'icons/look.stage.svg': '7d92689a910cff53743017d6e74dd6a799516fcea2a17ad24fbca3ce875a7aef'
  },
  'talks/llm-wiki/slides.md': {
    'assets/devday-current/answer-window.svg': '338f4c466ed3580ee7fa7bcc200f846e3fc716bd55aba82dc114acc9b5d46851',
    'assets/devday-current/output-map.svg': '22a046efff89f4222259c67118d9002c7b0ab01169a726ac3abfabc79dfc2fbd',
    'assets/devday-current/wiki-window.svg': 'ba0ab3c77095b049d714c97885d9a419fb6a38526b07fda173127e1e3c8efb35',
    'assets/expanded/agentic-routing.stage.svg': 'b4d19794cdd7cc6ef229a63559bfb1dc4dc134eccddad1044aac3e29982c4ca4',
    'assets/expanded/comparison-synthesis.stage.svg': '49abaab36886c60384e059f912f39dfefe5f6e0cba23e1bcaac20bde82e62af5',
    'assets/expanded/five-layers.stage.svg': 'b032d24d8a6a1c7003a96439b8055692f7ab1722fe00acdcc5684cadd7e9b88e',
    'assets/expanded/ingest-map.stage.svg': 'e1b15b107bb32a57ba3d0dee55851fbefda3cd71133665585a312900d0763d4b',
    'assets/expanded/knowledge-layers.stage.svg': '380755caa604b234b5fc733f80169c7269bb7d74cf119ec3c703034165275e2e',
    'assets/expanded/purpose-questions.stage.svg': '5a0ba93d2997957c2f6b549c2d0fb42aa9701ed0750b78adc902ba7c6151be09',
    'assets/expanded/query-reading.stage.svg': '23a0b4c2e653eb8ed1a92d24e8f6b12bab861fdd2d716f6151867c2f957449f6',
    'assets/expanded/rag-path.stage.svg': 'd067f99bf63038fe33489d4d472de830f22e05c767ee43b8ec2acb65bf7a413d',
    'assets/expanded/raw-wiki-rules.stage.svg': '8d05924ba836ae13aeff85c71277412fee9eb84258d7723afbaa91e6270c6be0',
    'assets/expanded/reflection-layers.stage.svg': '9bd0e18c53953bc94f26ddfd33f6ef70374955310e944f840f6bcb0ba9ce0f39',
    'assets/expanded/related-updates.stage.svg': '289ad2860b92c1cc271f5c463ccefc02498c541fed8e60e3bf8664905d976132',
    'assets/expanded/review-return.stage.svg': '89793eada512f03ea0bde92dc5e3c911bf77818c0f870677ff5642e8ade028ae',
    'assets/expanded/rules-graph.stage.svg': 'a9a9b4aac24aa4ced7a510e00848c73678a6e0cc1add0f456cddce46b266f950',
    'assets/expanded/saved-question.stage.svg': '00609839267fa58a585475d4ed9bc5d038389da29b7586103c48066ad1c0066d',
    'assets/expanded/session-plan.stage.svg': 'b5dafbea785ac8fe2b614cb470f9c62c1722eff38eda68ea7a7cb4852195a25b',
    'assets/expanded/shared-workspace.stage.svg': '7071c0d2dfa3f3c509abe2b29781134ff098b00b84395254f724d8696e3b1294',
    'assets/expanded/source-concept.stage.svg': 'da0ba2bf564dc25f19f10fbc9f395752adee366fa8e515be90542a96512c46ec',
    'assets/expanded/wiki-path.stage.svg': '1b4af698c5257332eae07cec47273cac628b7e19418668e0a87018b0532835fb',
    'assets/expanded/work-context.stage.svg': '922ec10cf9d249d4ee3719b2dddf8d976c4ea623ec6255ed77c6c1b9066e5285'
  },
  'talks/product-notes/slides.md': {
    '../../assets/examples/report.stage.svg': communityReport
  }
};

module.exports = { PERSONAL_LEGACY_SVGS };
