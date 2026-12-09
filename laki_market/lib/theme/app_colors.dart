import 'package:flutter/material.dart';

/// Color palette extracted from the Lakki Market logo plus dark-mode neutrals.
abstract final class AppColors {
  /// Logo green ("LAKKI" & left bag panel).
  static const Color primaryGreen = Color(0xFF13771D);

  /// Logo crimson red (top & inner right bag triangles).
  static const Color accentRed = Color(0xFFAD0101);

  /// Logo charcoal ("MARKET" & right bag panel).
  static const Color charcoal = Color(0xFF24292F);

  /// Logo deep black (bag handle & portrait outlines).
  static const Color black = Color(0xFF0B0B0D);

  /// Logo pure white (portrait background & clean surfaces).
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
