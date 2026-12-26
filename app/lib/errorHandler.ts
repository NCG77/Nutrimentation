/**
 * Error Handler Utility
 * Abstracts technical errors and returns user-friendly messages
 */

function readErrorProps(error: unknown): { code: string; message: string; status: number } {
  if (typeof error === "object" && error !== null) {
    const rec = error as Record<string, unknown>;
    return {
      code: typeof rec.code === "string" ? rec.code : "",
      message: typeof rec.message === "string" ? rec.message : "",
      status:
        typeof rec.status === "number"
          ? rec.status
          : typeof rec.statusCode === "number"
            ? rec.statusCode
            : 0,
    };
  }
  return { code: "", message: typeof error === "string" ? error : "", status: 0 };
}

export function getAuthErrorMessage(error: unknown): string {
  const { code: errorCode, message: errorMessage } = readErrorProps(error);

  const errorMap: Record<string, string> = {
    "auth/user-not-found": "Authentication failed. Please check your credentials and try again.",
    "auth/wrong-password": "Authentication failed. Please check your credentials and try again.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/user-disabled": "Account access disabled. Please contact support.",
    "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
    "auth/invalid-credential": "Authentication failed. Please check your email and password.",
    "auth/email-already-in-use": "Could not create account with that email. Try logging in instead.",
    "auth/weak-password": "Password should be at least 6 characters long.",
    "auth/operation-not-allowed": "This sign-in method is currently unavailable.",
    "auth/account-exists-with-different-credential": "Please try a different sign-in method for this email.",
    "auth/popup-blocked": "Popup blocked. Please allow popups and try again.",
    "auth/popup-closed-by-user": "Sign-in cancelled. Please try again.",
    "auth/cancelled-popup-request": "Sign-in cancelled. Please try again.",
    "auth/network-request-failed": "Connection error. Please check your internet and try again.",
  };

  if (errorMap[errorCode]) {
    return errorMap[errorCode];
  }

  if (/network/i.test(errorMessage)) {
    return "Connection error. Please check your internet and try again.";
  }

  if (/timeout/i.test(errorMessage)) {
    return "Request timed out. Please try again.";
  }

  return "An unexpected error occurred. Please try again.";
}

export function getAPIErrorMessage(
  error: unknown,
  context: "barcode" | "product" | "general" = "general"
): string {
  const { status, message } = readErrorProps(error);

  const statusMap: Record<number, string> = {
    400: "Invalid input provided. Please try again.",
    401: "Session expired or authentication failed. Please sign in again.",
    402: "Monthly quota reached. Check Care+ (₹49/mo) to unlock more!",
    403: "Access denied.",
    404: "Requested information could not be found.",
    429: "Service temporarily busy. Please wait a moment.",
    500: "An unexpected error occurred. Please try again later.",
    503: "Service temporarily unavailable. Please try again later.",
  };

  if (statusMap[status]) {
    return statusMap[status];
  }

  const contextMessages = {
    barcode: "Unable to process barcode. Please try again or enter it manually.",
    product: "Product information unavailable. Please try again or snap the label.",
    general: "An unexpected error occurred. Please try again.",
  };

  if (/network|fetch/i.test(message)) {
    return "Connection error. Please check your internet and try again.";
  }

  return contextMessages[context];
}

export function getGeneralErrorMessage(error: unknown): string {
  if (!error) return "An unexpected error occurred. Please try again.";

  const { code, message } = readErrorProps(error);
  if (code.includes("auth/")) {
    return getAuthErrorMessage(error);
  }
  if (/network/i.test(message)) {
    return "Connection error. Please check your internet and try again.";
  }
  if (/timeout/i.test(message)) {
    return "Request timed out. Please try again.";
  }
  if (/api/i.test(message)) {
    return "Service unavailable. Please try again later.";
  }
  return "An unexpected error occurred. Please try again.";
}

export function logErrorForDebug(error: unknown, context = ""): void {
  if (process.env.NODE_ENV === "development") {
    console.error(`[${context}]`, error);
  }
}
