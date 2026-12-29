/**
 * Everything a non-developer may want to change.
 * Room colours and light live in js/world/hours.js, all wording in js/i18n.js.
 */
export const CONFIG = {
  appUrl: { en: "https://app.hatipikal.com/en", es: "https://app.hatipikal.com/es" },
  email: "info@miriampdmoda.com",

  /** Official wordmark as an image, e.g. "img/wordmark.svg". Leave empty to use live text. */
  logo: "",

  /**
   * Where the contact form posts to (Formspree, Basin, your own webhook).
   * While this is empty the form opens the visitor's email app with the message filled in,
   * so nothing is ever reported as sent when it wasn't.
   */
  formEndpoint: "",

  /** Only profiles listed here are shown. Example: { name: "Instagram", url: "https://instagram.com/…" } */
  socials: [],
};
