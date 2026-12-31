# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# --- LexiQuest: R8 release build ---
# @capacitor-firebase/authentication references the optional Facebook SDK
# (FacebookAuthProviderHandler). We only use Google/email auth, so the
# Facebook classes are intentionally absent from the build.
-dontwarn com.facebook.CallbackManager$Factory
-dontwarn com.facebook.CallbackManager
-dontwarn com.facebook.FacebookCallback
-dontwarn com.facebook.login.LoginManager
-dontwarn com.facebook.login.widget.LoginButton

# Capacitor WebView JS bridge & plugins
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * extends com.getcapacitor.Plugin {
    @com.getcapacitor.PluginMethod <methods>;
}

# Firebase (Crashlytics / Firestore / Auth)
-keepattributes SourceFile,LineNumberTable
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# RevenueCat
-keep class com.revenuecat.purchases.** { *; }

# Google AdMob (Mobile Ads SDK)
-keep class com.google.android.gms.ads.** { *; }
