import tls from "node:tls";
import { AppError } from "../../shared/errors/app-error";
import { ErrorCodes } from "../../shared/errors/error-codes";
import type { UrlValidator } from "../security/url-validator.service";

export type SSLAnalyzerResult = {
  issuer: string;
  expiryDate: string;
  daysRemaining: number;
  tlsVersion: string;
};

export class SSLAnalyzer {
  constructor(private readonly urlValidator: UrlValidator) {}

  async analyze(url: URL): Promise<SSLAnalyzerResult> {
    if (url.protocol !== "https:") {
      throw new AppError("SSL analysis requires an HTTPS URL", 400, ErrorCodes.UNSUPPORTED_URL);
    }

    return new Promise((resolve, reject) => {
      let settled = false;

      const finish = (callback: () => void) => {
        if (settled) {
          return;
        }

        settled = true;
        callback();
      };

      const socket = tls.connect(
        {
          host: url.hostname,
          port: url.port ? Number(url.port) : 443,
          servername: url.hostname,
          lookup: this.urlValidator.createSafeLookup(),
          rejectUnauthorized: false
        },
        () => {
          const certificate = socket.getPeerCertificate();
          const expiryDate = certificate.valid_to ? new Date(certificate.valid_to) : undefined;

          if (!expiryDate || Number.isNaN(expiryDate.getTime())) {
            finish(() => reject(new Error("SSL certificate expiry date was not available")));
            socket.end();
            return;
          }

          const issuer = stringifyCertificateField(certificate.issuer?.O ?? certificate.issuer?.CN) ?? "Unknown";
          const daysRemaining = Math.ceil((expiryDate.getTime() - Date.now()) / 86_400_000);
          const tlsVersion = socket.getProtocol() ?? "Unknown";

          finish(() =>
            resolve({
              issuer,
              expiryDate: expiryDate.toISOString(),
              daysRemaining,
              tlsVersion
            })
          );

          socket.end();
        }
      );

      socket.setTimeout(10_000, () => {
        socket.destroy(new Error("SSL analysis timed out"));
      });

      socket.on("error", (error) => {
        finish(() => reject(error));
      });
    });
  }
}

const stringifyCertificateField = (value?: string | string[]): string | undefined => {
  return Array.isArray(value) ? value.join(", ") : value;
};
