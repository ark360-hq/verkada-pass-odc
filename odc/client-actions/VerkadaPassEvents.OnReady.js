// Block: VerkadaPassEvents, OnReady client action, JavaScript node.
// Block events: OnBleStateChanged(State Text), OnLockStateChanged(DoorId Text, State Text, DurationSeconds Integer),
//               OnAuthExpired(), OnError(Code Text, Message Text).
// Block client actions, each of which only triggers the matching event:
//               RaiseBleStateChanged, RaiseLockStateChanged, RaiseAuthExpired, RaiseError.
// JavaScript node output: ListenerId (Text). After the node, assign it to the block's local variable ListenerId.
// OnDestroy passes it back, so it removes only this instance's listeners. On a screen change ODC can run the new
// screen's OnReady before the old screen's OnDestroy, so one shared list would remove the new listeners.
// Whether an ODC block can subscribe this way is not proved yet (SPEC-0001-R13). The fallback is to poll GetState.
// MABS exposes Capacitor plugins on window.CapacitorPlugins. window.Capacitor.Plugins is the plain Capacitor fallback.
var plugin = (window.CapacitorPlugins && window.CapacitorPlugins.VerkadaPass) ||
  (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.VerkadaPass);
var store = window.__verkadaPassListeners = window.__verkadaPassListeners || {};
var id = "vp-" + Date.now() + "-" + Math.floor(Math.random() * 1e9);
var handles = [];
if (plugin && typeof plugin.addListener === "function") {
  handles.push(plugin.addListener("BleStateChanged", function (e) {
    $actions.RaiseBleStateChanged((e && e.State) || "");
  }));
  handles.push(plugin.addListener("LockStateChanged", function (e) {
    e = e || {};
    $actions.RaiseLockStateChanged(e.DoorId || "", e.State || "", typeof e.DurationSeconds === "number" ? e.DurationSeconds : 0);
  }));
  handles.push(plugin.addListener("AuthExpired", function () {
    $actions.RaiseAuthExpired();
  }));
  handles.push(plugin.addListener("Error", function (e) {
    e = e || {};
    $actions.RaiseError(e.Code || "Unknown", e.Message || "");
  }));
}
// addListener returns a Promise of each handle.
store[id] = handles;
$parameters.ListenerId = id;
