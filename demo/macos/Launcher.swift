import AppKit

@MainActor
final class Launcher: NSObject, NSApplicationDelegate {
    var window: NSWindow!
    var status: NSTextField!
    var openButton: NSButton!
    var statusItem: NSStatusItem!
    var server: Process?
    var poll: Timer?
    var starting = false
    var ready = false
    var stopping = false
    var log = ""
    let resources = Bundle.main.resourceURL!
    var labels: [String:String] = [:]
    var name = "Saecula"
    let address = URL(string: "http://127.0.0.1:5188/")!
    func text(_ key:String) -> String { labels[key] ?? key }

    func applicationDidFinishLaunching(_ notification:Notification) {
        let language = Locale.preferredLanguages.first?.hasPrefix("sv") == true ? "sv" : "en"
        if let data = try? Data(contentsOf:resources.appendingPathComponent("locales/\(language).json")), let values = try? JSONSerialization.jsonObject(with:data) as? [String:String] { labels = values }
        if let data = try? Data(contentsOf:resources.appendingPathComponent("RELEASE.json")), let release = try? JSONSerialization.jsonObject(with:data) as? [String:Any], let title = release["name"] as? String { name = title }
        let menu = NSMenu(), appMenu = NSMenu(), item = NSMenuItem()
        item.submenu = appMenu; menu.addItem(item)
        let help = NSMenuItem(title:text("demoLauncherHelp"),action:#selector(showHelp),keyEquivalent:""); help.target = self; appMenu.addItem(help)
        appMenu.addItem(.separator())
        let quit = NSMenuItem(title:text("demoLauncherQuit"),action:#selector(quitApp),keyEquivalent:"q"); quit.target = self; appMenu.addItem(quit)
        NSApp.mainMenu = menu
        statusItem = NSStatusBar.system.statusItem(withLength:NSStatusItem.variableLength)
        statusItem.button?.title = "✧"; statusItem.button?.toolTip = name
        let tray = NSMenu(); let reopen = NSMenuItem(title:text("demoLauncherOpen"),action:#selector(openGame),keyEquivalent:""); reopen.target = self; tray.addItem(reopen)
        let trayHelp = NSMenuItem(title:text("demoLauncherHelp"),action:#selector(showHelp),keyEquivalent:""); trayHelp.target = self; tray.addItem(trayHelp)
        tray.addItem(.separator()); let trayQuit = NSMenuItem(title:text("demoLauncherQuit"),action:#selector(quitApp),keyEquivalent:""); trayQuit.target = self; tray.addItem(trayQuit); statusItem.menu = tray
        window = NSWindow(contentRect:NSRect(x:0,y:0,width:520,height:390),styleMask:[.titled,.closable,.miniaturizable],backing:.buffered,defer:false)
        window.title = name; window.isReleasedWhenClosed = false; window.backgroundColor = NSColor(red:0.07,green:0.15,blue:0.20,alpha:1)
        let stack = NSStackView(); stack.orientation = .vertical; stack.alignment = .centerX; stack.spacing = 14; stack.translatesAutoresizingMaskIntoConstraints = false
        window.contentView!.addSubview(stack)
        NSLayoutConstraint.activate([stack.leadingAnchor.constraint(equalTo:window.contentView!.leadingAnchor,constant:34),stack.trailingAnchor.constraint(equalTo:window.contentView!.trailingAnchor,constant:-34),stack.centerYAnchor.constraint(equalTo:window.contentView!.centerYAnchor)])
        func label(_ value:String,_ size:CGFloat,_ color:NSColor) -> NSTextField { let field = NSTextField(wrappingLabelWithString:value); field.alignment = .center; field.textColor = color; field.font = .systemFont(ofSize:size); return field }
        let gold = NSColor(red:0.88,green:0.76,blue:0.53,alpha:1), muted = NSColor(red:0.70,green:0.77,blue:0.74,alpha:1)
        let seal = label("✧",32,gold); stack.addArrangedSubview(seal)
        let title = label(name,42,gold); title.font = NSFont(name:"Georgia",size:42); stack.addArrangedSubview(title)
        let subtitle = label(text("demoLauncherTitle"),19,gold); subtitle.font = NSFont(name:"Georgia",size:19); stack.addArrangedSubview(subtitle)
        stack.addArrangedSubview(label(text("demoLauncherBody"),13,muted))
        status = label(text("demoLauncherStarting"),12,muted); stack.addArrangedSubview(status)
        openButton = NSButton(title:text("demoLauncherOpen"),target:self,action:#selector(openGame)); openButton.bezelStyle = .rounded; openButton.isEnabled = false; openButton.keyEquivalent = "\r"; stack.addArrangedSubview(openButton)
        stack.addArrangedSubview(label(text("demoLauncherKeepOpen"),11,muted))
        let helpButton = NSButton(title:text("demoLauncherHelp"),target:self,action:#selector(showHelp)); helpButton.bezelStyle = .inline; stack.addArrangedSubview(helpButton)
        window.center(); window.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps:true)
        startServer()
    }
    func startServer() {
        guard !starting else { return }; starting = true; ready = false; stopping = false; log = ""; status.stringValue = text("demoLauncherStarting"); openButton.isEnabled = false
        let executable = resources.deletingLastPathComponent().appendingPathComponent("Helpers/saecula-node")
        guard FileManager.default.isExecutableFile(atPath:executable.path) else { fail(text("demoLauncherMissingRuntime")); return }
        let task = Process(), output = Pipe(); task.executableURL = executable; task.arguments = ["--jitless",resources.appendingPathComponent("server.mjs").path,"--no-open"]; task.currentDirectoryURL = resources; task.standardOutput = output; task.standardError = output
        output.fileHandleForReading.readabilityHandler = { [weak self] handle in
            let data = handle.availableData; guard !data.isEmpty else { handle.readabilityHandler = nil; return }
            let chunk = String(decoding:data,as:UTF8.self)
            Task { @MainActor [weak self] in self?.log = String(((self?.log ?? "") + chunk).suffix(16000)) }
        }
        task.terminationHandler = { [weak self] process in Task { @MainActor [weak self] in
            guard let self, self.server === process, !self.stopping else { return }
            if process.terminationStatus != 0 { self.fail(self.log) }
            else if !self.ready { self.checkReady() }
        }}
        server = task
        do { try task.run() } catch { fail(error.localizedDescription); return }
        var attempts = 0
        poll = Timer.scheduledTimer(withTimeInterval:0.25,repeats:true) { [weak self] timer in
            Task { @MainActor [weak self] in guard let self else { return }; attempts += 1; self.checkReady(); if self.ready { timer.invalidate() }; if attempts >= 120 && !self.ready { timer.invalidate(); self.fail(self.log) } }
        }
    }
    func checkReady() {
        guard !ready && !stopping else { return }
        var request = URLRequest(url:address.appendingPathComponent("__saecula_demo")); request.timeoutInterval = 1
        URLSession.shared.dataTask(with:request) { [weak self] data,_,_ in
            guard let data, let active = try? JSONSerialization.jsonObject(with:data) as? [String:Any], let expectedData = try? Data(contentsOf:Bundle.main.resourceURL!.appendingPathComponent("RELEASE.json")), let expected = try? JSONSerialization.jsonObject(with:expectedData) as? [String:Any], active["sourceRevision"] as? String == expected["sourceRevision"] as? String, active["build"] as? String == expected["build"] as? String else { return }
            Task { @MainActor [weak self] in guard let self, !self.ready, !self.stopping else { return }; self.ready = true; self.starting = false; self.poll?.invalidate(); self.status.stringValue = self.text("demoLauncherReady"); self.openButton.isEnabled = true; NSWorkspace.shared.open(self.address) }
        }.resume()
    }
    func fail(_ details:String) {
        poll?.invalidate(); starting = false; stopping = true; if server?.isRunning == true { server?.terminate() }; ready = false; openButton.isEnabled = false; status.stringValue = text("demoLauncherErrorTitle")
        let alert = NSAlert(); alert.messageText = text("demoLauncherErrorTitle"); alert.informativeText = text("demoLauncherErrorBody"); alert.addButton(withTitle:text("demoLauncherRetry")); alert.addButton(withTitle:text("demoLauncherQuit"))
        let detailView = NSTextField(wrappingLabelWithString:details); detailView.font = .monospacedSystemFont(ofSize:10,weight:.regular); detailView.frame = NSRect(x:0,y:0,width:420,height:100); detailView.isSelectable = true; alert.accessoryView = detailView
        window.makeKeyAndOrderFront(nil); if alert.runModal() == .alertFirstButtonReturn { startServer() } else { NSApp.terminate(nil) }
    }
    @objc func openGame() { if ready { NSWorkspace.shared.open(address) }; window.makeKeyAndOrderFront(nil) }
    @objc func showHelp() { NSWorkspace.shared.open(resources.appendingPathComponent("hjalp.html")) }
    @objc func quitApp() { NSApp.terminate(nil) }
    func applicationShouldTerminate(_ sender:NSApplication) -> NSApplication.TerminateReply {
        if ready && !stopping { let alert = NSAlert(); alert.messageText = text("demoLauncherConfirmQuitTitle"); alert.informativeText = text("demoLauncherConfirmQuitBody"); alert.addButton(withTitle:text("demoLauncherCancelQuit")); alert.addButton(withTitle:text("demoLauncherQuit")); if alert.runModal() == .alertFirstButtonReturn { return .terminateCancel } }
        return .terminateNow
    }
    func applicationWillTerminate(_ notification:Notification) { stopping = true; poll?.invalidate(); if server?.isRunning == true { server?.terminate(); server?.waitUntilExit() } }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication) -> Bool { false }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool) -> Bool { openGame(); return true }
}
@main struct SaeculaDemo {
    @MainActor static func main() {
        let app = NSApplication.shared
        let delegate = Launcher()
        app.setActivationPolicy(.regular)
        app.delegate = delegate
        app.run()
    }
}
