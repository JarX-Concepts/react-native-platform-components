import React_RCTAppDelegate
import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  // SceneDelegate starts React Native and sets this. Detox (20.51) finds the
  // React host only through the app delegate's `reactNativeFactory`, to
  // reload it between tests; without it every reload crashes the app.
  var reactNativeFactory: RCTReactNativeFactory?

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    true
  }
}
