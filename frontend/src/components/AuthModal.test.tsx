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
});
