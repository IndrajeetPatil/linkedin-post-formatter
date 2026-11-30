// Lints the source stylesheet. `vp run check` runs before any build, so the
// thresholds are measured on `src/style.css` as written; the `@import`s of the
// font packages stay unresolved, which keeps the numbers independent of
// hashed build output. Every threshold sits at the value measured today, so
// any growth fails the run. The recommended preset supplies every rule; this
// file tightens each threshold and turns its warnings into errors.
export default {
  extends: ["@projectwallace/stylelint-plugin/configs/recommended"],
  rules: {
    // Size and count limits.
    "projectwallace/max-file-size": 15294,
    "projectwallace/max-lines-of-code": 461,
    "projectwallace/max-rules": 104,
    "projectwallace/max-atrules": 14,
    "projectwallace/max-selectors": 124,
    "projectwallace/max-declarations": 323,
    "projectwallace/max-comments": [29, { ignoreCopyrightComments: true }],
    "projectwallace/max-comment-size": [
      3384,
      { ignoreCopyrightComments: true },
    ],
    // The rule accepts integers of at least 1 only; the stylesheet embeds
    // nothing, so 1 is the tightest value.
    "projectwallace/max-embedded-content-size": 1,

    // Complexity and specificity.
    "max-nesting-depth": 1,
    "selector-max-specificity": "0,5,0",
    "projectwallace/max-selector-complexity": 11,
    "projectwallace/max-selectors-per-rule": 3,
    "projectwallace/max-declarations-per-rule": 13,
    // Averages take integers only: 1.19, 2.95, and 2.45 round up.
    "projectwallace/max-average-selectors-per-rule": 2,
    "projectwallace/max-average-declarations-per-rule": 3,
    "projectwallace/max-average-selector-complexity": 3,
    "projectwallace/max-average-selector-specificity": [0, 1.2581, 0.4839],
    "projectwallace/max-important-ratio": 0,
    "projectwallace/min-selector-uniqueness-ratio": 0.7419,
    "projectwallace/min-declaration-uniqueness-ratio": 0.6656,
    "projectwallace/max-spacing-resets": 11,

    // Design tokens. Most rules accept integers of at least 1, so a kind the
    // stylesheet does not use sits at 1; the rest accept 0 and sit there.
    "projectwallace/max-unique-colors": 19,
    "projectwallace/max-unique-color-formats": 2,
    "projectwallace/max-unique-custom-properties": 17,
    "projectwallace/max-unique-font-families": 4,
    "projectwallace/max-unique-font-sizes": 10,
    "projectwallace/max-unique-line-heights": 6,
    "projectwallace/max-unique-border-radiuses": 4,
    "projectwallace/max-unique-media-queries": 7,
    "projectwallace/max-unique-units": 8,
    "projectwallace/max-unique-z-indexes": 1,
    "projectwallace/max-unique-box-shadows": 1,
    "projectwallace/max-unique-text-shadows": 1,
    "projectwallace/max-unique-gradients": 1,
    "projectwallace/max-unique-durations": 1,
    "projectwallace/max-unique-animation-functions": 1,
    "projectwallace/max-unique-keyframes": 0,
    "projectwallace/max-unique-supports-queries": 0,
    "projectwallace/max-unique-layers": 0,
  },
};
