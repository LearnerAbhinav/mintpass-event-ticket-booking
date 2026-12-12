import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';
import { AuthModal } from './AuthModal';

describe('AuthModal', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('validates registration fields client-side and surfaces API errors on login', async () => {
    const loginSpy = vi
      .spyOn(api, 'login')
      .mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'Invalid email or password.'));

    render(
      <AuthProvider>
        <AuthModal initialMode="login" isOpen={true} onClose={vi.fn()} />
      </AuthProvider>
    );

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'user@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'WrongPassword1!' },
    });
    const signInSubmit = screen
      .getAllByRole('button', { name: /^sign in$/i })
      .find((btn) => btn.getAttribute('type') === 'submit');
    fireEvent.click(signInSubmit!);

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith({
        email: 'user@example.com',
        password: 'WrongPassword1!',
      });
    });
    expect(await screen.findByText('Invalid email or password.')).toBeInTheDocument();

    // Switch to register tab and test short password validation
    fireEvent.click(screen.getByRole('button', { name: /^register$/i }));
    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Alex Rivera' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'short' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      await screen.findByText('Password must be at least 8 characters long.')
    ).toBeInTheDocument();
  });

  it('shows both user and admin demo accounts on sign in and logs in via demoLogin', async () => {
    const demoSpy = vi
      .spyOn(api, 'demoLogin')
      .mockResolvedValueOnce({
        token: 'demo-user-jwt',
        user: {
          id: 'demo-1',
          name: 'Demo Guest',
          email: 'demo@mintpass.app',
          role: 'user',
          createdAt: '2026-12-12T00:00:00.000Z',
        },
      })
      .mockResolvedValueOnce({
        token: 'demo-admin-jwt',
        user: {
          id: 'demo-2',
          name: 'Demo Admin',
          email: 'demo-admin@mintpass.app',
          role: 'admin',
          createdAt: '2026-12-12T00:00:00.000Z',
        },
      });
    const onClose = vi.fn();

    render(
      <AuthProvider>
        <AuthModal initialMode="login" isOpen={true} onClose={onClose} />
      </AuthProvider>
    );

    expect(screen.getByText('demo@mintpass.app')).toBeInTheDocument();
    expect(screen.getByText('demo-admin@mintpass.app')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /sign in as user/i }));
    await waitFor(() => {
      expect(demoSpy).toHaveBeenCalledWith('user');
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    expect(localStorage.getItem('mintpass_auth')).toContain('demo@mintpass.app');

    fireEvent.click(screen.getByRole('button', { name: /sign in as admin/i }));
    await waitFor(() => {
      expect(demoSpy).toHaveBeenCalledWith('admin');
      expect(onClose).toHaveBeenCalledTimes(2);
    });
    expect(localStorage.getItem('mintpass_auth')).toContain('demo-admin@mintpass.app');
  });
});
