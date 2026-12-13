/**
 * Input validation helpers for INTELFACE
 */

// Validate student name
export function validateStudentName(name: string): { valid: boolean; message?: string } {
    const trimmed = name.trim();

    if (!trimmed) {
        return { valid: false, message: 'Name is required' };
    }

    if (trimmed.length < 2) {
        return { valid: false, message: 'Name must be at least 2 characters' };
    }

    if (trimmed.length > 100) {
        return { valid: false, message: 'Name must be less than 100 characters' };
    }

    // Check for invalid characters
    if (!/^[a-zA-Z\s\-'.]+$/.test(trimmed)) {
        return { valid: false, message: 'Name contains invalid characters' };
    }

    return { valid: true };
}

// Validate class name
export function validateClassName(name: string): { valid: boolean; message?: string } {
    const trimmed = name.trim();

    if (!trimmed) {
        return { valid: false, message: 'Class name is required' };
    }

    if (trimmed.length < 2) {
        return { valid: false, message: 'Class name must be at least 2 characters' };
    }

    if (trimmed.length > 50) {
        return { valid: false, message: 'Class name must be less than 50 characters' };
    }

    return { valid: true };
}

// Validate roll number
export function validateRollNumber(roll: string): { valid: boolean; message?: string } {
    const trimmed = roll.trim();

    if (!trimmed) {
        return { valid: true }; // Roll is optional
    }

    if (trimmed.length > 20) {
        return { valid: false, message: 'Roll number must be less than 20 characters' };
    }

    // Check for alphanumeric with optional dashes
    if (!/^[a-zA-Z0-9\-]+$/.test(trimmed)) {
        return { valid: false, message: 'Roll number contains invalid characters' };
    }

    return { valid: true };
}

// Validate PIN
export function validatePIN(pin: string, minLength: number = 4): { valid: boolean; message?: string } {
    if (!pin) {
        return { valid: false, message: 'PIN is required' };
    }

    if (pin.length < minLength) {
        return { valid: false, message: `PIN must be at least ${minLength} digits` };
    }

    if (!/^\d+$/.test(pin)) {
        return { valid: false, message: 'PIN must contain only digits' };
    }

    return { valid: true };
}

// Validate date string
export function validateDateString(dateStr: string): { valid: boolean; message?: string } {
    if (!dateStr) {
        return { valid: false, message: 'Date is required' };
    }

    const date = new Date(dateStr);
    if (isNaN(date.getTime())) {
        return { valid: false, message: 'Invalid date format' };
    }

    return { valid: true };
}

// Sanitize string input
export function sanitizeString(input: string): string {
    return input.trim().replace(/\s+/g, ' ');
}

// Check if string is empty
export function isEmpty(value: string | null | undefined): boolean {
    return !value || value.trim().length === 0;
}

// Validate email (optional field)
export function validateEmail(email: string): { valid: boolean; message?: string } {
    const trimmed = email.trim();

    if (!trimmed) {
        return { valid: true }; // Email is optional
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
        return { valid: false, message: 'Invalid email format' };
    }

    return { valid: true };
}
