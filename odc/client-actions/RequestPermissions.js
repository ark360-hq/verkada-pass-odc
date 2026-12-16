// Client action: RequestPermissions
// JavaScript node. Common outputs: Success (Boolean), ErrorCode (Text), ErrorMessage (Text).
// Inputs: Bluetooth (Boolean), Location (Boolean), Notifications (Boolean).
// Outputs: BluetoothStatus, LocationStatus, NotificationStatus (Text: granted, denied, prompt, restricted or notApplicable).
// Tell the worker why before calling this: Bluetooth unlocks doors, location is used for geofence checks.
// MABS exposes Capacitor plugins on window.CapacitorPlugins. window.Capacitor.Plugins is the plain Capacitor fallback.
var plugin = (window.CapacitorPlugins && window.CapacitorPlugins.VerkadaPass) ||
  (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.VerkadaPass);
$parameters.Success = false;
$parameters.ErrorCode = "";
$parameters.ErrorMessage = "";
$parameters.BluetoothStatus = "";
$parameters.LocationStatus = "";
$parameters.NotificationStatus = "";
function finish(r) {
  r = r || {};
  $parameters.Success = r.Success === true;
  $parameters.ErrorCode = r.ErrorCode || ($parameters.Success ? "" : "Unknown");
  $parameters.ErrorMessage = r.ErrorMessage || "";
  $parameters.BluetoothStatus = r.BluetoothStatus || "";
  $parameters.LocationStatus = r.LocationStatus || "";
  $parameters.NotificationStatus = r.NotificationStatus || "";
  $resolve();
}
function fail(e) {
  finish({ Success: false, ErrorCode: "Unknown", ErrorMessage: (e && e.message) || "The Verkada Pass plugin call failed." });
}
if (!plugin) {
  finish({ Success: false, ErrorCode: "PluginUnavailable", ErrorMessage: "The Verkada Pass plugin is not in this build. Generate a new mobile package that includes it." });
} else {
  try {
    plugin.RequestPermissions({ Bluetooth: $parameters.Bluetooth === true, Location: $parameters.Location === true, Notifications: $parameters.Notifications === true }).then(finish).catch(fail);
  } catch (e) {
    fail(e);
  }
}
