# Passed to the app, for R8 (SPEC-0007-R21). Verkada's packages ship no rules, so the plugin does.
# Capacitor already keeps the plugin class. Without any one of these, the build or the app fails.

# JNA, which runs Verkada's encryption library, finds its own classes and fields by name. JNA publishes two more rules,
# for classes that build on it. Verkada's SDK 1.2.0 uses none.
-keep class com.sun.jna.* { *; }

# Optional classes that Android does not have. JNA and Ktor work without them.
-dontwarn java.awt.*
-dontwarn org.slf4j.impl.StaticLoggerBinder
