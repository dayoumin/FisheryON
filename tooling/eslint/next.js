/** @type {import("eslint").Linter.Config} */
module.exports = {
  extends: [
    "./base.js",
    "next/core-web-vitals",
  ],
  rules: {
    // Next.js 특화 규칙
    "@next/next/no-html-link-for-pages": "error",
  },
};
