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
}
