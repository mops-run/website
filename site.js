// The form, the consent banner and the tracking of the README (Bot guard, Consent banner, Tracking). The form goes to
// The Agency API with a token that the API signed when the page loaded. With "yes" stored, Customer.io's Data Pipelines
// snippet records the visit with its click IDs, and a form the API takes identifies the visitor and sends the event
// "Tell me more submitted".
const CHOICE = "mops-consent";
const UTM_TAGS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
const CLICK_IDS = ["gclid", "gbraid", "wbraid", "fbclid", "li_fat_id", "msclkid", "ttclid"];
// The write key of the JavaScript source "mops.run" of the mops workspace; it only sends data, so it is public.
const WRITE_KEY = "b5c0a184e52452339783";
// The Data Pipelines host of the EU data centre.
const EDGE_URL = "https://cdp-eu.customer.io";
// The API of the form: api.mops.run on mops.run, and port 8000 of the page's host elsewhere, as in make run.
const API = location.hostname === "mops.run" ? "https://api.mops.run/v0" : `${location.protocol}//${location.hostname}:8000/v0`;
// The youngest token, in ms, that the API takes: longer than a scripted post takes.
const TOKEN_AGE = 3000;
const form = document.querySelector("#tell-me-more form");
const formError = document.getElementById("form-error");
// Customer.io's queue once tracking started, for the form's calls.
let analytics = null;

function storedChoice() {
  try {
    return localStorage.getItem(CHOICE);
  } catch {
    return null;
  }
}

function storeChoice(choice) {
  try {
    localStorage.setItem(CHOICE, choice);
  } catch {
    // Without storage the banner asks again on the next visit.
  }
}

/** The parameters of the page's URL that have one of the names, as an object. */
function urlParameters(names) {
  const query = new URLSearchParams(location.search);
  return Object.fromEntries(names.filter((name) => query.has(name)).map((name) => [name, query.get(name)]));
}

/**
 * Customer.io's JavaScript source snippet, version 4.15.3, without its own page() call: window.cioanalytics queues
 * the calls until the script that load() adds takes them over.
 */
function loadCustomerIo() {
  // prettier-ignore
  !function(){var i="cioanalytics", analytics=(window[i]=window[i]||[]);if(!analytics.initialize)if(analytics.invoked)window.console&&console.error&&console.error("Snippet included twice.");else{analytics.invoked=!0;analytics.methods=["trackSubmit","trackClick","trackLink","trackForm","pageview","identify","reset","group","track","ready","alias","debug","page","once","off","on","addSourceMiddleware","addIntegrationMiddleware","setAnonymousId","addDestinationMiddleware"];analytics.factory=function(e){return function(){var t=Array.prototype.slice.call(arguments);t.unshift(e);analytics.push(t);return analytics}};for(var e=0;e<analytics.methods.length;e++){var key=analytics.methods[e];analytics[key]=analytics.factory(key)}analytics.load=function(key,e){var t=document.createElement("script");t.type="text/javascript";t.async=!0;t.setAttribute('data-global-customerio-analytics-key', i);t.src=EDGE_URL+"/v1/analytics-js/snippet/" + key + "/analytics.min.js";var n=document.getElementsByTagName("script")[0];n.parentNode.insertBefore(t,n);analytics._writeKey=key;analytics._loadOptions=e};analytics.SNIPPET_VERSION="4.15.3";
    analytics.load(WRITE_KEY);
  }}();
  return window.cioanalytics;
}

function startTracking() {
  analytics = loadCustomerIo();
  analytics.page(urlParameters(CLICK_IDS));
}

/** A token of the API, or null when the API does not answer. */
async function fetchToken() {
  try {
    const response = await fetch(`${API}/tell-me-more/token`);
    return response.ok ? (await response.json()).token : null;
  } catch {
    return null;
  }
}

let token = fetchToken();

/** Whether the API takes the form: a 202 answer to its post. */
async function post(body) {
  try {
    const response = await fetch(`${API}/tell-me-more`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return response.status === 202;
  } catch {
    return false;
  }
}

let sending = false;

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  // A second press while a form is sent would count twice toward the API's limit.
  if (sending) return;
  sending = true;
  formError.hidden = true;
  if (!(await token)) {
    // The first request failed: a new token, sent once it is old enough for the API.
    token = fetchToken();
    if (await token) await new Promise((resolve) => setTimeout(resolve, TOKEN_AGE));
  }
  const email = form.elements.email.value;
  // The ticked interests, as the keys of their fields interest_<interest>, in the order of the form.
  const interests = [...form.querySelectorAll(".interests input:checked")].map((box) => box.name.replace("interest_", ""));
  // Without a token the API would answer like a passing post and drop the address, so nothing is sent.
  const taken = (await token) !== null && (await post({ email, interests, website: form.elements.website.value, token: await token }));
  sending = false;
  if (!taken) {
    formError.hidden = false;
    return;
  }
  location.hash = "thanks";
  if (analytics) {
    analytics.identify(email, { email });
    analytics.track("Tell me more submitted", { ...urlParameters([...UTM_TAGS, ...CLICK_IDS]), interests });
  }
});

const choice = storedChoice();
if (choice === "yes") {
  startTracking();
} else if (choice === null) {
  const banner = document.getElementById("consent-banner");
  banner.hidden = false;
  banner.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    storeChoice(button.value);
    banner.hidden = true;
    if (button.value === "yes") startTracking();
  });
}
