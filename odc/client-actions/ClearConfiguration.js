// Client action: ClearConfiguration
// JavaScript node. Common outputs: Success (Boolean), ErrorCode (Text), ErrorMessage (Text).
// Inputs: none. Outputs: none.
// Call on sign-out, and before Configure when the credential may be another person's.
// MABS exposes Capacitor plugins on window.CapacitorPlugins. window.Capacitor.Plugins is the plain Capacitor fallback.
var plugin = (window.CapacitorPlugins && window.CapacitorPlugins.VerkadaPass) ||
  (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.VerkadaPass);
$parameters.Success = false;
$parameters.ErrorCode = "";
$parameters.ErrorMessage = "";
function finish(r) {
  r = r || {};
  $parameters.Success = r.Success === true;
  $parameters.ErrorCode = r.ErrorCode || ($parameters.Success ? "" : "Unknown");
  $parameters.ErrorMessage = r.ErrorMessage || "";
  $resolve();
}
function fail(e) {
  finish({ Success: false, ErrorCode: "Unknown", ErrorMessage: (e && e.message) || "The Verkada Pass plugin call failed." });
}
if (!plugin) {
  finish({ Success: false, ErrorCode: "PluginUnavailable", ErrorMessage: "The Verkada Pass plugin is not in this build. Generate a new mobile package that includes it." });
} else {
  try {
    plugin.ClearConfiguration().then(finish).catch(fail);
  } catch (e) {
    fail(e);
  }
}
