// Screen Recording permission for Kaptin, replacing the x86_64-only `mac-screen-capture-permissions` CLI.
//
// macOS attributes a child process's TCC checks to its responsible app, so when Kaptin spawns this helper
// the answer is Kaptin's own permission (the same mechanism that lets the aperture recorder capture).
//
//   screen-capture-permissions check     prints "true" or "false" (CGPreflightScreenCaptureAccess, no prompt)
//   screen-capture-permissions request   shows the system prompt once and adds Kaptin to the Screen Recording
//                                        list in System Settings; prints the current answer
import CoreGraphics
import Foundation

let command = CommandLine.arguments.dropFirst().first ?? "check"

switch command {
case "check":
	print(CGPreflightScreenCaptureAccess())
case "request":
	print(CGRequestScreenCaptureAccess())
default:
	FileHandle.standardError.write("Unknown command \(command). Use check or request.\n".data(using: .utf8)!)
	exit(2)
}
