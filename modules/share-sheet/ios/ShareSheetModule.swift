import ExpoModulesCore

/// The iOS share sheet. Answers true when the person finished sharing or saving, and false however else it closed.
/// React Native's own Share never answers when an option was chosen but not finished, for example "Save to Files"
/// followed by closing the sheet before Files has opened.
public final class ShareSheetModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ShareSheet")

    AsyncFunction("share") { (message: String?, url: URL?, subject: String?, promise: Promise) in
      guard let presenter = appContext?.utilities?.currentViewController() else {
        throw NoScreenException()
      }
      let items: [Any] = [message as Any?, url as Any?].compactMap { $0 }
      let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
      if let subject {
        sheet.setValue(subject, forKey: "subject")
      }
      // iOS calls this once, after the sheet has gone. Cancelling inside Files leaves the sheet open and calls nothing.
      sheet.completionWithItemsHandler = { _, completed, _, error in
        if let error {
          promise.reject(error)
        } else {
          promise.resolve(completed)
        }
      }
      // On a wide screen the sheet is a popover, which crashes without a place to point at.
      SceneGeometry.anchorPopover(of: sheet, to: presenter.view)
      presenter.present(sheet, animated: true)
    }
    .runOnQueue(.main)
  }
}

internal final class NoScreenException: Exception, @unchecked Sendable {
  override var reason: String {
    "There is no screen to open the share sheet from"
  }
}
