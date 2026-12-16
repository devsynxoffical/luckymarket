import 'package:flutter/material.dart';

/// Official Laki Market color palette plus dark-mode neutrals.
abstract final class AppColors {
  /// Primary Forest Green (#176B45).
  static const Color primaryGreen = Color(0xFF176B45);

  /// Main Warm Off-White background (#ECEFE9) so white cards stand out clearly.
  static const Color warmWhite = Color(0xFFECEFE9);

  /// Primary Text Charcoal (#242B27).
  static const Color charcoal = Color(0xFF242B27);

  /// Secondary Surface Soft Grey Green (#E8EDE8).
  static const Color softGreyGreen = Color(0xFFE8EDE8);

  /// Accent Muted Amber (#D99A35) for special badges.
  static const Color mutedAmber = Color(0xFFD99A35);

  /// Destructive / error crimson red.
  static const Color accentRed = Color(0xFFAD0101);

  /// Deep black (dark mode background).
  static const Color black = Color(0xFF0B0B0D);

  /// Pure white (cards & light surfaces).
  static const Color white = Color(0xFFFFFFFF);

  /// Dark mode card/surface charcoal.
  static const Color darkCard = Color(0xFF1A1D21);

  /// Dark mode secondary text light grey.
  static const Color darkSecondaryText = Color(0xFFB5BDC6);

  /// Dark mode subtle border/divider grey.
  static const Color darkBorder = Color(0xFF2E343C);

  /// Vibrant Facebook-style background palette for text Announcements.
  static const List<Color> announcementPalette = [
    Color(0xFF0B6E4F), // Emerald Green
    Color(0xFF1877F2), // Facebook Blue
    Color(0xFF6D28D9), // Royal Purple
    Color(0xFFD9383A), // Coral Red
    Color(0xFFD97706), // Warm Amber
    Color(0xFF0F766E), // Deep Teal
    Color(0xFF1F2937), // Dark Slate
  ];
}
