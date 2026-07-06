import crypto from "crypto";
import config from "../config/config";

type JwtPayload = Record<string, string | number | boolean | null | string[]>;

type VerifiedJwtPayload = JwtPayload & {
  exp?: number;
  iat?: number;
};

const base64Url = (value: string) => {
  return Buffer.from(value).toString("base64url");
};

const sign = (unsignedToken: string) => {
  return crypto
    .createHmac("sha256", config.jwt.secret)
    .update(unsignedToken)
    .digest("base64url");
};

const isEqualSignature = (signature: string, expectedSignature: string) => {
  const signatureBuffer = Buffer.from(signature);
  const expectedSignatureBuffer = Buffer.from(expectedSignature);

  return (
    signatureBuffer.length === expectedSignatureBuffer.length &&
    crypto.timingSafeEqual(signatureBuffer, expectedSignatureBuffer)
  );
};

export const createBearerToken = (payload: JwtPayload) => {
  const now = Math.floor(Date.now() / 1000);
  const expiresIn = config.jwt.expiresInSeconds;
  const header = {
    alg: "HS256",
    typ: "JWT",
  };
  const tokenPayload = {
    ...payload,
    iat: now,
    exp: now + expiresIn,
  };

  const unsignedToken = [
    base64Url(JSON.stringify(header)),
    base64Url(JSON.stringify(tokenPayload)),
  ].join(".");

  const signature = sign(unsignedToken);

  return {
    token: `${unsignedToken}.${signature}`,
    expiresIn,
  };
};

export const getBearerToken = (authorizationHeader?: string) => {
  if (!authorizationHeader) return null;

  const [type, token] = authorizationHeader.split(" ");

  if (type !== "Bearer" || !token) return null;

  return token;
};

export const verifyBearerToken = (token: string) => {
  try {
    const [header, payload, signature] = token.split(".");

    if (!header || !payload || !signature) {
      return {
        valid: false,
        payload: null,
      };
    }

    const unsignedToken = `${header}.${payload}`;
    const expectedSignature = sign(unsignedToken);

    if (!isEqualSignature(signature, expectedSignature)) {
      return {
        valid: false,
        payload: null,
      };
    }

    const decodedPayload = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as VerifiedJwtPayload;

    if (
      !decodedPayload.exp ||
      decodedPayload.exp < Math.floor(Date.now() / 1000)
    ) {
      return {
        valid: false,
        payload: null,
      };
    }

    return {
      valid: true,
      payload: decodedPayload,
    };
  } catch (error) {
    return {
      valid: false,
      payload: null,
    };
  }
};
