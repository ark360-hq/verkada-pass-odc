// Client action: GetState
// JavaScript node. Common outputs: Success (Boolean), ErrorCode (Text), ErrorMessage (Text).
// Inputs: none.
// Outputs: BleState (Text: stopped, starting, running or unauthorised), IsConfigured (Boolean), SdkLinked (Boolean),
// LastErrorCode (Text), LastErrorMessage (Text).
// Poll this if the events block cannot be used.
// MABS exposes Capacitor plugins on window.CapacitorPlugins. window.Capacitor.Plugins is the plain Capacitor fallback.
var plugin = (window.CapacitorPlugins && window.CapacitorPlugins.VerkadaPass) ||
  (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.VerkadaPass);
$parameters.Success = false;
$parameters.ErrorCode = "";
$parameters.ErrorMessage = "";
$parameters.BleState = "stopped";
$parameters.IsConfigured = false;
$parameters.SdkLinked = false;
$parameters.LastErrorCode = "";
$parameters.LastErrorMessage = "";
function finish(r) {
  r = r || {};
  $parameters.Success = r.Success === true;
  $parameters.ErrorCode = r.ErrorCode || ($parameters.Success ? "" : "Unknown");
  $parameters.ErrorMessage = r.ErrorMessage || "";
  $parameters.BleState = r.BleState || "stopped";
  $parameters.IsConfigured = r.IsConfigured === true;
  $parameters.SdkLinked = r.SdkLinked === true;
  $parameters.LastErrorCode = r.LastErrorCode || "";
  $parameters.LastErrorMessage = r.LastErrorMessage || "";
  $resolve();
}
function fail(e) {
  finish({ Success: false, ErrorCode: "Unknown", ErrorMessage: (e && e.message) || "The Verkada Pass plugin call failed." });
}
if (!plugin) {
  finish({ Success: false, ErrorCode: "PluginUnavailable", ErrorMessage: "The Verkada Pass plugin is not in this build. Generate a new mobile package that includes it." });
} else {
  try {
    plugin.GetState().then(finish).catch(fail);
  } catch (e) {
    fail(e);
  }
}
