import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:google_sign_in/google_sign_in.dart';

class AuthUserInfo {
  const AuthUserInfo({
    required this.uid,
    required this.email,
    this.displayName,
    this.phoneNumber,
  });

  final String uid;
  final String email;
  final String? displayName;
  final String? phoneNumber;
}

class AuthActionResult {
  const AuthActionResult({
    required this.success,
    this.user,
    this.errorMessage,
  });

  const AuthActionResult.ok(AuthUserInfo user)
      : success = true,
        user = user,
        errorMessage = null;

  const AuthActionResult.fail(String message)
      : success = false,
        user = null,
        errorMessage = message;

  final bool success;
  final AuthUserInfo? user;
  final String? errorMessage;
}

abstract class AuthBackendAdapter {
  AuthUserInfo? get currentUser;
  Future<AuthActionResult> signInWithEmail(String email, String password);
  Future<AuthActionResult> createAccountWithEmail({
    required String name,
    required String phone,
    required String email,
    required String password,
  });
  Future<AuthActionResult> sendPasswordResetEmail(String email);
  Future<AuthActionResult> signInWithGoogle();
  Future<void> signOut();
}

class FirebaseAuthAdapter implements AuthBackendAdapter {
  bool _googleInitialized = false;

  FirebaseAuth? get _auth {
    if (Firebase.apps.isEmpty) return null;
    return FirebaseAuth.instance;
  }

  AuthUserInfo? _fromUser(User? user) {
    if (user == null) return null;
    return AuthUserInfo(
      uid: user.uid,
      email: user.email ?? '',
      displayName: user.displayName,
      phoneNumber: user.phoneNumber,
    );
  }

  @override
  AuthUserInfo? get currentUser => _fromUser(_auth?.currentUser);

  @override
  Future<AuthActionResult> signInWithEmail(
    String email,
    String password,
  ) async {
    final auth = _auth;
    if (auth == null) {
      return const AuthActionResult.fail(
        'Firebase is not initialized on this device.',
      );
    }
    try {
      final cred = await auth.signInWithEmailAndPassword(
        email: email.trim(),
        password: password,
      );
      final user = _fromUser(cred.user);
      if (user == null) {
        return const AuthActionResult.fail('Unable to sign in.');
      }
      return AuthActionResult.ok(user);
    } on FirebaseAuthException catch (e) {
      return AuthActionResult.fail(_mapFirebaseError(e));
    } catch (_) {
      return const AuthActionResult.fail('Sign in failed. Please try again.');
    }
  }

  @override
  Future<AuthActionResult> createAccountWithEmail({
    required String name,
    required String phone,
    required String email,
    required String password,
  }) async {
    final auth = _auth;
    if (auth == null) {
      return const AuthActionResult.fail(
        'Firebase is not initialized on this device.',
      );
    }
    try {
      final cred = await auth.createUserWithEmailAndPassword(
        email: email.trim(),
        password: password,
      );
      if (cred.user != null && name.trim().isNotEmpty) {
        await cred.user!.updateDisplayName(name.trim());
        await cred.user!.reload();
      }
      final user = _fromUser(auth.currentUser ?? cred.user);
      if (user == null) {
        return const AuthActionResult.fail('Unable to create account.');
      }
      return AuthActionResult.ok(
        AuthUserInfo(
          uid: user.uid,
          email: user.email,
          displayName: name.trim().isNotEmpty ? name.trim() : user.displayName,
          phoneNumber: phone.trim().isNotEmpty ? phone.trim() : user.phoneNumber,
        ),
      );
    } on FirebaseAuthException catch (e) {
      return AuthActionResult.fail(_mapFirebaseError(e));
    } catch (_) {
      return const AuthActionResult.fail(
        'Account creation failed. Please try again.',
      );
    }
  }

  @override
  Future<AuthActionResult> sendPasswordResetEmail(String email) async {
    final auth = _auth;
    if (auth == null) {
      return const AuthActionResult.fail(
        'Firebase is not initialized on this device.',
      );
    }
    try {
      await auth.sendPasswordResetEmail(email: email.trim());
      return AuthActionResult.ok(
        AuthUserInfo(uid: '', email: email.trim()),
      );
    } on FirebaseAuthException catch (e) {
      return AuthActionResult.fail(_mapFirebaseError(e));
    } catch (_) {
      return const AuthActionResult.fail(
        'Could not send password reset email.',
      );
    }
  }

  @override
  Future<AuthActionResult> signInWithGoogle() async {
    final auth = _auth;
    if (auth == null) {
      return const AuthActionResult.fail(
        'Firebase is not initialized on this device.',
      );
    }
    try {
      if (!_googleInitialized) {
        await GoogleSignIn.instance.initialize();
        _googleInitialized = true;
      }
      final googleUser = await GoogleSignIn.instance.authenticate();
      final idToken = googleUser.authentication.idToken;
      if (idToken == null || idToken.isEmpty) {
        return const AuthActionResult.fail(
          'Google Sign-In did not return an ID token. Check SHA-1 in Firebase Console.',
        );
      }
      final authz = await googleUser.authorizationClient.authorizationForScopes(
        const ['email'],
      );
      final credential = GoogleAuthProvider.credential(
        idToken: idToken,
        accessToken: authz?.accessToken,
      );
      final userCred = await auth.signInWithCredential(credential);
      final user = _fromUser(userCred.user);
      if (user == null) {
        return const AuthActionResult.fail('Google Sign-In failed.');
      }
      return AuthActionResult.ok(user);
    } on GoogleSignInException catch (e) {
      if (e.code == GoogleSignInExceptionCode.canceled) {
        return const AuthActionResult.fail('Google Sign-In cancelled.');
      }
      return AuthActionResult.fail('Google Sign-In error: ${e.description ?? e.code.name}');
    } on FirebaseAuthException catch (e) {
      return AuthActionResult.fail(_mapFirebaseError(e));
    } catch (_) {
      return const AuthActionResult.fail(
        'Google Sign-In failed. Ensure SHA-1 fingerprint is added in Firebase Console.',
      );
    }
  }

  @override
  Future<void> signOut() async {
    try {
      await _auth?.signOut();
    } catch (_) {}
    try {
      if (_googleInitialized) {
        await GoogleSignIn.instance.signOut();
      }
    } catch (_) {}
  }

  String _mapFirebaseError(FirebaseAuthException e) {
    return switch (e.code) {
      'user-not-found' => 'No account found for this email.',
      'wrong-password' => 'Incorrect password. Please try again.',
      'invalid-credential' => 'Invalid email or password.',
      'email-already-in-use' => 'An account already exists with this email.',
      'weak-password' => 'Password is too weak (use at least 6-8 characters).',
      'invalid-email' => 'Please enter a valid email address.',
      'user-disabled' => 'This account has been disabled.',
      'too-many-requests' => 'Too many attempts. Please wait and try again.',
      'network-request-failed' => 'Network error. Check your internet connection.',
      _ => e.message ?? 'Authentication failed.',
    };
  }
}

/// High-level authentication service used by [AppState].
class AuthService {
  AuthService({AuthBackendAdapter? adapter})
      : _adapter = adapter ?? FirebaseAuthAdapter();

  final AuthBackendAdapter _adapter;

  AuthUserInfo? get currentUser => _adapter.currentUser;

  Future<AuthActionResult> signInWithEmail({
    required String email,
    required String password,
  }) =>
      _adapter.signInWithEmail(email, password);

  Future<AuthActionResult> createAccountWithEmail({
    required String name,
    required String phone,
    required String email,
    required String password,
  }) =>
      _adapter.createAccountWithEmail(
        name: name,
        phone: phone,
        email: email,
        password: password,
      );

  Future<AuthActionResult> sendPasswordResetEmail(String email) =>
      _adapter.sendPasswordResetEmail(email);

  Future<AuthActionResult> signInWithGoogle() => _adapter.signInWithGoogle();

  Future<AuthActionResult> signInWithFacebook() async {
    return const AuthActionResult.fail(
      'Facebook Login requires a Meta App ID & Secret configured in Firebase Console.',
    );
  }

  Future<void> signOut() => _adapter.signOut();
}
