/// Centralized backend connection switch for Lakki Market.
///
/// Phase 1 (Frontend-only delivery): [enableBackend] is `false`, so all
/// backend REST API, Socket.IO, and backend-triggered FCM push requests stay
/// disabled while Firebase Email/Password and Google Authentication remain
/// independently active.
class BackendConfig {
  const BackendConfig._();

  static const bool enableBackend = bool.fromEnvironment(
    'LAKI_ENABLE_BACKEND',
    defaultValue: false,
  );
  static const String apiBaseUrl = String.fromEnvironment(
    'LAKI_API_BASE_URL',
    defaultValue: '',
  );
  static const String socketUrl = String.fromEnvironment(
    'LAKI_SOCKET_URL',
    defaultValue: '',
  );

  static bool get isApiEnabled => enableBackend && apiBaseUrl.trim().isNotEmpty;
  static bool get isSocketEnabled =>
      enableBackend && socketUrl.trim().isNotEmpty;
  static bool get isPushNotificationsEnabled => enableBackend;
}
