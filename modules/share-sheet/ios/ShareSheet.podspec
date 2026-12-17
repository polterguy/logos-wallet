Pod::Spec.new do |s|
  s.name           = 'ShareSheet'
  s.version        = '1.0.0'
  s.summary        = 'The iOS share sheet, with an answer for every way it can close'
  s.license        = 'MIT'
  s.author         = 'Thomas Hansen'
  s.homepage       = 'https://github.com/polterguy/logos-wallet'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/polterguy/logos-wallet.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
