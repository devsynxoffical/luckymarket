/// Centralized backend connection switch for Lakki Market.
///
/// Connects to `marketplace-backend` by default so Admin Portal changes
/// (settings, banners, categories, locations, packages, moderation, maintenance
/// mode) and app actions sync bidirectionally in real time.
///
/// Override via `--dart-define`:
/// - `LAKI_ENABLE_BACKEND=true|false`
/// - `LAKI_API_BASE_URL=https://api.lakkimarket.pk`
/// - `LAKI_SOCKET_URL=https://api.lakkimarket.pk`
class BackendConfig {
  const BackendConfig._();

  static const bool enableBackend = bool.fromEnvironment(
    'LAKI_ENABLE_BACKEND',
    defaultValue: true,
  );
  static const String apiBaseUrl = String.fromEnvironment(
    'LAKI_API_BASE_URL',
    defaultValue: 'https://backend-production-0ef3ea89.up.railway.app',
  );
  static const String socketUrl = String.fromEnvironment(
    'LAKI_SOCKET_URL',
    defaultValue: 'https://backend-production-0ef3ea89.up.railway.app',
  );

  static bool get isApiEnabled => enableBackend && apiBaseUrl.trim().isNotEmpty;
  static bool get isSocketEnabled =>
      enableBackend && socketUrl.trim().isNotEmpty;
  static bool get isPushNotificationsEnabled => enableBackend;
}
