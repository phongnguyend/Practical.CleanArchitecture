import AVFoundation
import QuickLook
import ReplayKit
import UIKit
import Vision

final class PhoneMedia: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate, QLPreviewControllerDataSource, RPPreviewViewControllerDelegate, AVAudioRecorderDelegate {
    private static let shared = PhoneMedia()
    private var audio: AVAudioRecorder?
    private var file: URL?
    private var state = "idle"
    private var session = 0
    private var screen = false
    private var timeout: Timer?
    private var scanning = false

    static func execute(_ command: String) -> String {
        if !Thread.isMainThread {
            return DispatchQueue.main.sync {
                shared.run(command)
            }
        }
        return shared.run(command)
    }

    private var presenter: UIViewController? {
        var parent = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            .flatMap { $0.windows }.first { $0.isKeyWindow }?.rootViewController
        while let presented = parent?.presentedViewController {
            parent = presented
        }
        return parent
    }

    private func run(_ command: String) -> String {
        switch command {
        case "status":
            break
        case "reset":
            session += 1
            stop()
            if let file {
                try? FileManager.default.removeItem(at: file)
            }
            file = nil
            state = "idle"
        case "stop":
            stop()
        case "photo", "qr", "video":
            guard UIImagePickerController.isSourceTypeAvailable(.camera) else {
                return "error:Camera unavailable on this device."
            }
            scanning = command == "qr"
            let picker = UIImagePickerController()
            picker.sourceType = .camera
            picker.mediaTypes = [command == "video" ? "public.movie" : "public.image"]
            picker.videoMaximumDuration = 180
            picker.delegate = self
            state = "waiting"
            presenter?.present(picker, animated: true)
        case "voice":
            state = "waiting"
            let id = session
            AVAudioSession.sharedInstance().requestRecordPermission { allowed in
                DispatchQueue.main.async {
                    guard id == self.session else {
                        return
                    }
                    if allowed {
                        self.record()
                    } else {
                        self.state = "error:Microphone permission is required."
                    }
                }
            }
        case "screen":
            state = "waiting"
            let id = session
            let recorder = RPScreenRecorder.shared()
            recorder.isMicrophoneEnabled = false
            recorder.startRecording { error in
                DispatchQueue.main.async {
                    guard self.session == id else {
                        if error == nil {
                            recorder.stopRecording { _, _ in }
                        }
                        return
                    }
                    if error != nil {
                        self.state = "error:Screen recording unavailable or cancelled."
                        return
                    }
                    self.screen = true
                    self.state = "recording"
                    self.timeout = Timer.scheduledTimer(withTimeInterval: 180, repeats: false) { _ in
                        self.stop()
                    }
                }
            }
        case "preview":
            preview()
        case "share":
            if let file, let parent = presenter {
                let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
                sheet.popoverPresentationController?.sourceView = parent.view
                sheet.popoverPresentationController?.sourceRect = CGRect(x: parent.view.bounds.midX, y: parent.view.bounds.midY, width: 1, height: 1)
                parent.present(sheet, animated: true)
            }
        default:
            if command.hasPrefix("signature:") {
                signature(Data(command.dropFirst(10).utf8))
            }
        }
        return state
    }

    private func record() {
        do {
            let sound = AVAudioSession.sharedInstance()
            try sound.setCategory(.playAndRecord, options: [.defaultToSpeaker])
            try sound.setActive(true)
            let url = destination("m4a")
            audio = try AVAudioRecorder(url: url, settings: [
                AVFormatIDKey: Int(kAudioFormatMPEG4AAC),
                AVSampleRateKey: 44100,
                AVNumberOfChannelsKey: 1
            ])
            audio?.delegate = self
            file = url
            if audio?.record(forDuration: 180) == true {
                state = "recording"
                return
            }
        } catch {
            audio = nil
        }
        state = "error:Microphone unavailable."
        try? AVAudioSession.sharedInstance().setActive(false)
    }

    func audioRecorderDidFinishRecording(_ recorder: AVAudioRecorder, successfully flag: Bool) {
        if recorder === audio {
            state = flag ? "ready" : "error:Audio capture failed."
            audio = nil
            try? AVAudioSession.sharedInstance().setActive(false)
        }
    }

    private func stop() {
        if let audio {
            audio.stop()
            self.audio = nil
            try? AVAudioSession.sharedInstance().setActive(false)
            state = "ready"
        }
        if screen {
            screen = false
            timeout?.invalidate()
            let id = session
            state = "waiting"
            RPScreenRecorder.shared().stopRecording { preview, _ in
                DispatchQueue.main.async {
                    guard id == self.session else {
                        return
                    }
                    guard let preview else {
                        self.state = "error:Could not preview the recording."
                        return
                    }
                    preview.previewControllerDelegate = self
                    self.presenter?.present(preview, animated: true)
                    self.state = "idle"
                }
            }
        }
    }

    func previewControllerDidFinish(_ previewController: RPPreviewViewController) {
        previewController.dismiss(animated: true)
    }

    func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
        state = "idle"
        picker.dismiss(animated: true)
    }

    func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
        defer {
            picker.dismiss(animated: true)
        }
        do {
            if let movie = info[.mediaURL] as? URL {
                let url = destination(movie.pathExtension)
                try FileManager.default.copyItem(at: movie, to: url)
                file = url
            } else if let image = info[.originalImage] as? UIImage, let data = image.jpegData(compressionQuality: 0.94) {
                if scanning {
                    let request = VNDetectBarcodesRequest()
                    request.symbologies = [.qr]
                    try VNImageRequestHandler(data: data, options: [:]).perform([request])
                    if let value = request.results?.first?.payloadStringValue {
                        state = "qr:" + value
                    } else {
                        state = "error:No QR code found. Try a closer picture."
                    }
                    return
                }
                let url = destination("jpg")
                try data.write(to: url)
                file = url
            }
            state = file == nil ? "error:Camera did not return a file." : "ready"
        } catch {
            state = "error:Could not process capture."
        }
    }

    private func destination(_ ext: String) -> URL {
        FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString).appendingPathExtension(ext)
    }

    private func signature(_ data: Data) {
        do {
            let lines = try JSONDecoder().decode([[[CGFloat]]].self, from: data)
            let format = UIGraphicsImageRendererFormat()
            format.scale = 1
            let png = UIGraphicsImageRenderer(size: CGSize(width: 1200, height: 600), format: format).pngData { renderer in
                let ctx = renderer.cgContext
                ctx.setFillColor(UIColor.white.cgColor)
                ctx.fill(CGRect(x: 0, y: 0, width: 1200, height: 600))
                ctx.setLineWidth(5)
                ctx.setLineCap(.round)
                ctx.setStrokeColor(UIColor(red: 0.09, green: 0.16, blue: 0.32, alpha: 1).cgColor)
                for line in lines {
                    ctx.beginPath()
                    for (index, pair) in line.enumerated() where pair.count == 2 {
                        let point = CGPoint(x: pair[0] * 1200, y: pair[1] * 600)
                        if index == 0 {
                            ctx.move(to: point)
                        }
                        ctx.addLine(to: point)
                    }
                    ctx.strokePath()
                }
            }
            let url = destination("png")
            try png.write(to: url)
            if let previous = file {
                try? FileManager.default.removeItem(at: previous)
            }
            file = url
            state = "ready"
        } catch {
            state = "error:Could not save signature."
        }
    }

    private func preview() {
        let controller = QLPreviewController()
        controller.dataSource = self
        presenter?.present(controller, animated: true)
    }

    func numberOfPreviewItems(in controller: QLPreviewController) -> Int {
        file == nil ? 0 : 1
    }

    func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> QLPreviewItem {
        file! as NSURL
    }
}
