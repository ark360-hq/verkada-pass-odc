require 'digest'
require 'fileutils'
require 'json'

package = JSON.parse(File.read(File.join(__dir__, 'package.json')))

# SPEC-0007-R09. Verkada publishes no pod, and CocoaPods does not run prepare_command for a pod
# installed from a local path, which is how Capacitor installs plugins. So this file downloads
# Verkada's own release when it is read by `pod install`, and checks it against the checksum in
# Verkada's Package.swift. The binary lands in the build machine's copy of this package and is
# never committed or packed (ADR-0001). Set VERKADA_PASS_STUB=1 to build without the SDK.
module VerkadaPassSdkDownload
  RELEASES = 'https://github.com/verkada/Verkada-Pass-iOS-SDK/releases/download'.freeze
  # Keep the same as Package.swift. A test compares them.
  CHECKSUMS = {
    '1.0.5' => '8ec32e4796c300de1fd7ea044c4781118e30320d300e3e6967a7b993138460ae',
    '0.5.3' => '127ec741ee1b9e4139ac11d69a0642aa4f03f2679e8c83d8bb7649870d3bcb69'
  }.freeze

  # Swift older than 6.3 cannot read SDK 0.6.0 or later (ADR-0007).
  def self.version
    output = IO.popen(%w[xcrun swift --version], err: File::NULL, &:read)
    found = output[/Swift version (\d+\.\d+)/, 1]
    raise 'Verkada Pass: could not read the Swift version.' unless found

    Gem::Version.new(found) >= Gem::Version.new('6.3') ? '1.0.5' : '0.5.3'
  end

  def self.fetch(root, version)
    folder = File.join('ios', 'VerkadaSDK', version)
    target = File.join(root, folder)
    framework = File.join(target, 'VerkadaPassSDK.xcframework')
    unless File.exist?(File.join(framework, 'Info.plist'))
      FileUtils.rm_rf(target)
      FileUtils.mkdir_p(target)
      zip = File.join(target, 'sdk.zip')
      url = "#{RELEASES}/#{version}/VerkadaPassSDK.xcframework.zip"
      system('curl', '-fsSL', '--retry', '3', '-o', zip, url) || raise("Verkada Pass: could not download #{url}")
      unless Digest::SHA256.file(zip).hexdigest == CHECKSUMS.fetch(version)
        FileUtils.rm_rf(target)
        raise "Verkada Pass: checksum mismatch for SDK #{version}. Nothing was installed."
      end
      system('unzip', '-qo', zip, '-d', target) || raise('Verkada Pass: could not unpack the SDK.')
      FileUtils.rm_f(zip)
    end
    File.join(folder, 'VerkadaPassSDK.xcframework')
  end
end

Pod::Spec.new do |s|
  s.name = 'Ark360CapacitorVerkadaPass'
  s.version = package['version']
  s.summary = package['description']
  s.license = package['license']
  s.homepage = 'https://github.com/ark360-hq/verkada-pass-odc'
  s.author = package['author']
  s.source = { :git => 'https://github.com/ark360-hq/verkada-pass-odc.git', :tag => "v#{s.version}" }
  s.source_files = 'ios/Sources/**/*.swift'
  s.resource_bundles = { 'Ark360CapacitorVerkadaPassPrivacy' => ['ios/Sources/VerkadaPassPlugin/PrivacyInfo.xcprivacy'] }
  s.ios.deployment_target = '15.0'
  s.dependency 'Capacitor'
  s.swift_version = '5.9'

  unless ENV['VERKADA_PASS_STUB'] == '1'
    sdk_version = VerkadaPassSdkDownload.version
    s.vendored_frameworks = VerkadaPassSdkDownload.fetch(__dir__, sdk_version)
    # The SDK's interface file imports KeychainAccess and Clibsodium but uses nothing from them, and
    # their code is already inside the SDK. Empty modules satisfy the imports (ADR-0007).
    shims = %w[KeychainAccess Clibsodium].map { |name| "\"${PODS_TARGET_SRCROOT}/ios/ModuleShims/#{name}\"" }
    settings = { 'SWIFT_INCLUDE_PATHS' => "$(inherited) #{shims.join(' ')}" }
    if sdk_version.start_with?('1.')
      settings['SWIFT_ACTIVE_COMPILATION_CONDITIONS'] = '$(inherited) VERKADA_PASS_SDK_1'
    end
    s.pod_target_xcconfig = settings
  end
end
