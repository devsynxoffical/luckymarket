import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';

import 'app_colors.dart';

/// Application theme built from [AppColors].
abstract final class AppTheme {
  static const String logoAsset = 'assets/images/logo.png';
  static const String onboardingBikeAsset = 'assets/images/onboarding_bike.jpg';

  static const MethodChannel _systemBarsChannel = MethodChannel(
    'com.lakkimarket.app/system_bars',
  );

  /// Applies [style] via both Flutter's [SystemChrome] and our native Android
  /// [MethodChannel] so Android 15 (API 35) always updates bar background colors.
  static void applyNativeSystemBars(SystemUiOverlayStyle style) {
    SystemChrome.setSystemUIOverlayStyle(style);
    try {
      _systemBarsChannel.invokeMethod<void>('setSystemBars', <String, dynamic>{
        'statusBarColor': style.statusBarColor?.toARGB32(),
        'navBarColor': style.systemNavigationBarColor?.toARGB32(),
        'lightStatusIcons': style.statusBarIconBrightness == Brightness.light,
        'lightNavIcons':
            style.systemNavigationBarIconBrightness == Brightness.light,
      });
    } catch (_) {
      // Ignore on non-Android platforms or unit test bindings.
    }
  }

  /// Theme-aware system bar style matching normal screen headers and scaffolds.
  static SystemUiOverlayStyle systemUiOverlayStyleFor(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final navBg = theme.scaffoldBackgroundColor;
    return isDark
        ? SystemUiOverlayStyle(
            statusBarColor: AppColors.black,
            statusBarIconBrightness: Brightness.light,
            statusBarBrightness: Brightness.dark,
            systemNavigationBarColor: navBg,
            systemNavigationBarDividerColor: navBg,
            systemNavigationBarIconBrightness: Brightness.light,
          )
        : SystemUiOverlayStyle(
            statusBarColor: AppColors.warmWhite,
            statusBarIconBrightness: Brightness.dark,
            statusBarBrightness: Brightness.light,
            systemNavigationBarColor: navBg,
            systemNavigationBarDividerColor: navBg,
            systemNavigationBarIconBrightness: Brightness.dark,
          );
  }

  static const ColorScheme colorScheme = ColorScheme(
    brightness: Brightness.light,
    primary: AppColors.primaryGreen,
    onPrimary: AppColors.white,
    primaryContainer: AppColors.primaryGreen,
    onPrimaryContainer: AppColors.white,
    secondary: AppColors.mutedAmber,
    onSecondary: AppColors.white,
    secondaryContainer: AppColors.softGreyGreen,
    onSecondaryContainer: AppColors.charcoal,
    tertiary: AppColors.accentRed,
    onTertiary: AppColors.white,
    tertiaryContainer: AppColors.accentRed,
    onTertiaryContainer: AppColors.white,
    error: AppColors.accentRed,
    onError: AppColors.white,
    errorContainer: AppColors.accentRed,
    onErrorContainer: AppColors.white,
    surface: AppColors.warmWhite,
    onSurface: AppColors.charcoal,
    onSurfaceVariant: AppColors.charcoal,
    outline: AppColors.softGreyGreen,
    outlineVariant: AppColors.softGreyGreen,
    shadow: AppColors.black,
    scrim: AppColors.black,
    inverseSurface: AppColors.charcoal,
    onInverseSurface: AppColors.white,
    inversePrimary: AppColors.primaryGreen,
  );

  static const ColorScheme darkColorScheme = ColorScheme(
    brightness: Brightness.dark,
    primary: AppColors.primaryGreen,
    onPrimary: AppColors.white,
    primaryContainer: AppColors.primaryGreen,
    onPrimaryContainer: AppColors.white,
    secondary: AppColors.mutedAmber,
    onSecondary: AppColors.white,
    secondaryContainer: AppColors.darkCard,
    onSecondaryContainer: AppColors.white,
    tertiary: AppColors.accentRed,
    onTertiary: AppColors.white,
    tertiaryContainer: AppColors.accentRed,
    onTertiaryContainer: AppColors.white,
    error: AppColors.accentRed,
    onError: AppColors.white,
    errorContainer: AppColors.accentRed,
    onErrorContainer: AppColors.white,
    surface: AppColors.darkCard,
    onSurface: AppColors.white,
    onSurfaceVariant: AppColors.darkSecondaryText,
    outline: AppColors.darkBorder,
    outlineVariant: AppColors.darkBorder,
    shadow: AppColors.black,
    scrim: AppColors.black,
    inverseSurface: AppColors.white,
    onInverseSurface: AppColors.black,
    inversePrimary: AppColors.primaryGreen,
  );

  static ThemeData get lightTheme {
    final borderRadius = BorderRadius.circular(10);
    final baseTextTheme = ThemeData.light().textTheme;
    final poppinsTextTheme = GoogleFonts.poppinsTextTheme(baseTextTheme).apply(
      bodyColor: AppColors.charcoal,
      displayColor: AppColors.charcoal,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      fontFamily: GoogleFonts.poppins().fontFamily,
      textTheme: poppinsTextTheme,
      primaryTextTheme: poppinsTextTheme,
      scaffoldBackgroundColor: AppColors.warmWhite,
      cardColor: AppColors.white,
      dividerColor: AppColors.softGreyGreen,
      appBarTheme: const AppBarTheme(
        backgroundColor: AppColors.warmWhite,
        foregroundColor: AppColors.charcoal,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: false,
        systemOverlayStyle: SystemUiOverlayStyle(
          statusBarColor: AppColors.warmWhite,
          statusBarIconBrightness: Brightness.dark,
          statusBarBrightness: Brightness.light,
          systemNavigationBarColor: AppColors.warmWhite,
          systemNavigationBarDividerColor: AppColors.warmWhite,
          systemNavigationBarIconBrightness: Brightness.dark,
        ),
        iconTheme: IconThemeData(color: AppColors.charcoal),
        titleTextStyle: TextStyle(
          color: AppColors.charcoal,
          fontSize: 19,
          fontWeight: FontWeight.w700,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.primaryGreen,
          foregroundColor: AppColors.white,
          minimumSize: const Size.fromHeight(50),
          elevation: 0,
          textStyle: const TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
          shape: RoundedRectangleBorder(borderRadius: borderRadius),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.charcoal,
          backgroundColor: AppColors.white,
          minimumSize: const Size.fromHeight(50),
          side: const BorderSide(color: AppColors.softGreyGreen, width: 1.4),
          textStyle: const TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
          shape: RoundedRectangleBorder(borderRadius: borderRadius),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: AppColors.primaryGreen,
          textStyle: const TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.white,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 14,
        ),
        hintStyle: TextStyle(
          color: AppColors.charcoal.withValues(alpha: 0.58),
          fontSize: 14,
        ),
        border: OutlineInputBorder(
          borderRadius: borderRadius,
          borderSide: BorderSide(
            color: AppColors.charcoal.withValues(alpha: 0.16),
          ),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: borderRadius,
          borderSide: BorderSide(
            color: AppColors.charcoal.withValues(alpha: 0.16),
          ),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: borderRadius,
          borderSide: const BorderSide(
            color: AppColors.primaryGreen,
            width: 1.5,
          ),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: borderRadius,
          borderSide: const BorderSide(color: AppColors.accentRed),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: borderRadius,
          borderSide: const BorderSide(color: AppColors.accentRed, width: 1.5),
        ),
      ),
      floatingActionButtonTheme: const FloatingActionButtonThemeData(
        backgroundColor: AppColors.primaryGreen,
        foregroundColor: AppColors.white,
      ),
      cardTheme: CardThemeData(
        color: AppColors.white,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: const BorderSide(color: AppColors.softGreyGreen),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: AppColors.softGreyGreen,
        selectedColor: AppColors.primaryGreen,
        labelStyle: const TextStyle(color: AppColors.charcoal, fontSize: 12),
        side: const BorderSide(color: AppColors.softGreyGreen),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
      iconTheme: const IconThemeData(color: AppColors.charcoal),
      dividerTheme: const DividerThemeData(
        color: AppColors.softGreyGreen,
      ),
    );
  }

  static ThemeData get darkTheme {
    final borderRadius = BorderRadius.circular(12);
    final baseTextTheme = ThemeData.dark().textTheme;
    final poppinsTextTheme = GoogleFonts.poppinsTextTheme(baseTextTheme).apply(
      bodyColor: AppColors.white,
      displayColor: AppColors.white,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: darkColorScheme,
      fontFamily: GoogleFonts.poppins().fontFamily,
      textTheme: poppinsTextTheme,
      primaryTextTheme: poppinsTextTheme,
      scaffoldBackgroundColor: AppColors.black,
      cardColor: AppColors.darkCard,
      dividerColor: AppColors.darkBorder,
      appBarTheme: const AppBarTheme(
        backgroundColor: AppColors.darkCard,
        foregroundColor: AppColors.white,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: false,
        systemOverlayStyle: SystemUiOverlayStyle(
          statusBarColor: AppColors.darkCard,
          statusBarIconBrightness: Brightness.light,
          statusBarBrightness: Brightness.dark,
          systemNavigationBarColor: AppColors.black,
          systemNavigationBarDividerColor: AppColors.black,
          systemNavigationBarIconBrightness: Brightness.light,
        ),
        iconTheme: IconThemeData(color: AppColors.white),
        titleTextStyle: TextStyle(
          color: AppColors.white,
          fontSize: 20,
          fontWeight: FontWeight.w700,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.primaryGreen,
          foregroundColor: AppColors.white,
          minimumSize: const Size.fromHeight(50),
          elevation: 0,
          textStyle: const TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
          shape: RoundedRectangleBorder(borderRadius: borderRadius),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.white,
          backgroundColor: AppColors.darkCard,
          minimumSize: const Size.fromHeight(50),
          side: const BorderSide(color: AppColors.darkBorder),
          textStyle: const TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
          shape: RoundedRectangleBorder(borderRadius: borderRadius),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: AppColors.primaryGreen,
          textStyle: const TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.darkCard,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 14,
        ),
        hintStyle: const TextStyle(
          color: AppColors.darkSecondaryText,
          fontSize: 14,
        ),
        labelStyle: const TextStyle(color: AppColors.darkSecondaryText),
        border: OutlineInputBorder(
          borderRadius: borderRadius,
          borderSide: const BorderSide(color: AppColors.darkBorder),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: borderRadius,
          borderSide: const BorderSide(color: AppColors.darkBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: borderRadius,
          borderSide: const BorderSide(
            color: AppColors.primaryGreen,
            width: 1.5,
          ),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: borderRadius,
          borderSide: const BorderSide(color: AppColors.accentRed),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: borderRadius,
          borderSide: const BorderSide(color: AppColors.accentRed, width: 1.5),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: AppColors.darkCard,
        surfaceTintColor: Colors.transparent,
        titleTextStyle: const TextStyle(
          color: AppColors.white,
          fontSize: 18,
          fontWeight: FontWeight.w700,
        ),
        contentTextStyle: const TextStyle(
          color: AppColors.darkSecondaryText,
          fontSize: 14,
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: AppColors.darkBorder),
        ),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: AppColors.darkCard,
        surfaceTintColor: Colors.transparent,
      ),
      popupMenuTheme: PopupMenuThemeData(
        color: AppColors.darkCard,
        surfaceTintColor: Colors.transparent,
        textStyle: const TextStyle(color: AppColors.white),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: const BorderSide(color: AppColors.darkBorder),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: AppColors.darkCard,
        indicatorColor: AppColors.primaryGreen.withValues(alpha: 0.22),
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 11.5,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? AppColors.primaryGreen : AppColors.darkSecondaryText,
          );
        }),
      ),
      cardTheme: CardThemeData(
        color: AppColors.darkCard,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: const BorderSide(color: AppColors.darkBorder),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: AppColors.darkCard,
        labelStyle: const TextStyle(color: AppColors.white, fontSize: 12),
        side: const BorderSide(color: AppColors.darkBorder),
      ),
      iconTheme: const IconThemeData(color: AppColors.white),
      dividerTheme: const DividerThemeData(color: AppColors.darkBorder),
      snackBarTheme: const SnackBarThemeData(
        backgroundColor: AppColors.charcoal,
        contentTextStyle: TextStyle(color: AppColors.white),
      ),
    );
  }
}
