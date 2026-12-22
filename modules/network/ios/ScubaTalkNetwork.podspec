Pod::Spec.new do |s|
  s.name           = 'ScubaTalkNetwork'
  s.version        = '1.0.0'
  s.summary        = 'IPv4-first connections to scubaboard.com'
  s.author         = 'Majani Plus'
  s.homepage       = 'https://scubatalk.app'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.dependency 'Expo'
  s.dependency 'React-Core'
  s.dependency 'SDWebImage'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
