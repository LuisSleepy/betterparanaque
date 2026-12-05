// Commit headers start with a gitmoji shortcode followed by a colon,
// e.g. ":bug:: fix weather fallback" or ":sparkles:: add committees page".
// See https://gitmoji.dev for the list of shortcodes.
export default {
  extends: ['@commitlint/config-conventional'],
  parserPreset: {
    parserOpts: {
      headerPattern: /^(:[a-z0-9_+-]+:): (.+)$/,
      headerCorrespondence: ['type', 'subject'],
    },
  },
  rules: {
    // The "type" is the gitmoji shortcode, so the conventional type list
    // and casing rules don't apply. The header pattern enforces the format.
    'type-enum': [0],
    'type-case': [0],
  },
};
