import 'package:flutter/material.dart';

import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/auth_widgets.dart';
import 'main_shell_screen.dart';

/// Create Account screen with clean minimal fields and full dark/light theme support.
class CreateAccountScreen extends StatefulWidget {
  const CreateAccountScreen({super.key});

  @override
  State<CreateAccountScreen> createState() => _CreateAccountScreenState();
}

class _CreateAccountScreenState extends State<CreateAccountScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  bool _obscurePassword = true;
  bool _obscureConfirm = true;
  bool _submitting = false;

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  Future<void> _submitCreateAccount() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _submitting = true);
    final res = await AppScope.of(context).registerWithEmail(
      name: _nameController.text,
      phone: _phoneController.text,
      email: _emailController.text,
      password: _passwordController.text,
    );
    if (!mounted) return;
    setState(() => _submitting = false);
    if (!res.success) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res.errorMessage ?? 'Unable to create account.'),
          backgroundColor: AppColors.accentRed,
        ),
      );
      return;
    }
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute<void>(builder: (_) => const MainShellScreen()),
      (route) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            LakkiBackHeader(title: l10n.t('create_account')),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
                child: Column(
                  children: [
                    const Center(
                      child: LakkiLogoBadge(
                        size: 88,
                        padding: 12,
                        borderRadius: 22,
                      ),
                    ),
                    const SizedBox(height: 18),
                    LakkiFormCard(
                      child: Form(
                        key: _formKey,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            LakkiLabeledField(
                              hintText: l10n.t('full_name_hint'),
                              controller: _nameController,
                              textInputAction: TextInputAction.next,
                              validator: (value) {
                                if ((value?.trim() ?? '').isEmpty) {
                                  return l10n.t('enter_name_error');
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 14),
                            LakkiLabeledField(
                              hintText: l10n.t('phone_hint'),
                              controller: _phoneController,
                              keyboardType: TextInputType.phone,
                              textInputAction: TextInputAction.next,
                              validator: (value) {
                                if ((value?.trim() ?? '').length < 10) {
                                  return l10n.t('enter_phone_error');
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 14),
                            LakkiLabeledField(
                              hintText: 'Email',
                              controller: _emailController,
                              keyboardType: TextInputType.emailAddress,
                              textInputAction: TextInputAction.next,
                              validator: (value) {
                                final text = value?.trim() ?? '';
                                if (text.isEmpty || !text.contains('@')) {
                                  return l10n.t('valid_email_error');
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 14),
                            LakkiLabeledField(
                              hintText: 'Password',
                              controller: _passwordController,
                              obscureText: _obscurePassword,
                              textInputAction: TextInputAction.next,
                              suffixIcon: IconButton(
                                onPressed: () {
                                  setState(
                                    () => _obscurePassword = !_obscurePassword,
                                  );
                                },
                                icon: Icon(
                                  _obscurePassword
                                      ? Icons.visibility_outlined
                                      : Icons.visibility_off_outlined,
                                  color: onSurfaceVariant,
                                ),
                              ),
                              validator: (value) {
                                if ((value ?? '').length < 8) {
                                  return l10n.t('password_length_error');
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 14),
                            LakkiLabeledField(
                              hintText: l10n.t('confirm_password_hint'),
                              controller: _confirmPasswordController,
                              obscureText: _obscureConfirm,
                              textInputAction: TextInputAction.done,
                              suffixIcon: IconButton(
                                onPressed: () {
                                  setState(
                                    () => _obscureConfirm = !_obscureConfirm,
                                  );
                                },
                                icon: Icon(
                                  _obscureConfirm
                                      ? Icons.visibility_outlined
                                      : Icons.visibility_off_outlined,
                                  color: onSurfaceVariant,
                                ),
                              ),
                              validator: (value) {
                                if (value != _passwordController.text) {
                                  return l10n.t('passwords_mismatch_error');
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 20),
                            ElevatedButton(
                              onPressed: _submitting ? null : _submitCreateAccount,
                              child: Text(l10n.t('create_account')),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          '${l10n.t('already_have_account')} ',
                          style: TextStyle(
                            fontSize: 13.5,
                            color: onSurfaceVariant,
                          ),
                        ),
                        GestureDetector(
                          onTap: () => Navigator.of(context).pop(),
                          child: Text(
                            l10n.t('sign_in'),
                            style: const TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.primaryGreen,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
