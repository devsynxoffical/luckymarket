/// Configurable owner contact details and social media links.
class OwnerConfig {
  const OwnerConfig({
    this.whatsappNumber,
    this.callNumber,
    this.facebookUrl,
    this.whatsappChannelUrl,
    this.youtubeUrl,
    this.tiktokUrl,
    this.instagramUrl,
    this.otherSocialUrl,
    this.otherSocialLabel,
  });

  final String? whatsappNumber;
  final String? callNumber;
  final String? facebookUrl;
  final String? whatsappChannelUrl;
  final String? youtubeUrl;
  final String? tiktokUrl;
  final String? instagramUrl;
  final String? otherSocialUrl;
  final String? otherSocialLabel;

  static const OwnerConfig defaultConfig = OwnerConfig(
    whatsappNumber: '+92 345 2652908',
    callNumber: '+92 345 2652908',
    facebookUrl: 'https://www.facebook.com/share/1Gce5XorGq/',
    whatsappChannelUrl: 'https://whatsapp.com/channel/0029VbDnz4k8vd1VWu5CCU0R',
    youtubeUrl: 'https://youtube.com/@lakkimarket?si=Xwnsn5otNVBjmU7H',
    tiktokUrl: 'https://www.tiktok.com/@lakkimarket?_r=1&_t=ZS-93Fn0eTCaQ',
  );
}
