Pod::Spec.new do |s|
  s.name = 'PhoneMedia'
  s.version = '1.0.0'
  s.summary = 'Classified Ads device media playground'
  s.homepage = 'https://github.com/phongnguyend/Practical.CleanArchitecture'
  s.author = 'Classified Ads'
  s.license = { :type => 'MIT' }
  s.source = { :git => s.homepage + '.git' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
  s.frameworks = 'Vision', 'AVFoundation', 'QuickLook', 'ReplayKit'
end
