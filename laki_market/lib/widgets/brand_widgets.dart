import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Official brand SVG logos and WhatsApp-branded action button.
class BrandLogos {
  static const String googleSvg = 'assets/icons/google_logo.svg';
  static const String facebookSvg = 'assets/icons/facebook_logo.svg';
  static const String whatsappSvg = 'assets/icons/whatsapp_logo.svg';
  static const Color whatsappGreen = Color(0xFF25D366);

  static Widget google({double size = 20}) => SvgPicture.asset(
        googleSvg,
        width: size,
        height: size,
      );

  static Widget facebook({double size = 20}) => SvgPicture.asset(
        facebookSvg,
        width: size,
        height: size,
      );

  static Widget whatsapp({double size = 18}) => SvgPicture.asset(
        whatsappSvg,
        width: size,
        height: size,
      );
}
