// Client action: RemoteUnlock
// JavaScript node. Common outputs: Success (Boolean), ErrorCode (Text), ErrorMessage (Text).
// Inputs: DoorId (Text). Outputs: DurationSeconds (Integer, 0 when the SDK gives none).
// DoorId must come from the last FetchDoors in this app run. Otherwise the result is DoorNotFound.
// MABS exposes Capacitor plugins on window.CapacitorPlugins. window.Capacitor.Plugins is the plain Capacitor fallback.
var plugin = (window.CapacitorPlugins && window.CapacitorPlugins.VerkadaPass) ||
  (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.VerkadaPass);
$parameters.Success = false;
$parameters.ErrorCode = "";
$parameters.ErrorMessage = "";
$parameters.DurationSeconds = 0;
function finish(r) {
  r = r || {};
  $parameters.Success = r.Success === true;
  $parameters.ErrorCode = r.ErrorCode || ($parameters.Success ? "" : "Unknown");
  $parameters.ErrorMessage = r.ErrorMessage || "";
  $parameters.DurationSeconds = typeof r.DurationSeconds === "number" ? r.DurationSeconds : 0;
  $resolve();
}
function fail(e) {
  finish({ Success: false, ErrorCode: "Unknown", ErrorMessage: (e && e.message) || "The Verkada Pass plugin call failed." });
}
if (!plugin) {
  finish({ Success: false, ErrorCode: "PluginUnavailable", ErrorMessage: "The Verkada Pass plugin is not in this build. Generate a new mobile package that includes it." });
} else {
  try {
    plugin.RemoteUnlock({ DoorId: $parameters.DoorId }).then(finish).catch(fail);
  } catch (e) {
    fail(e);
  }
}
