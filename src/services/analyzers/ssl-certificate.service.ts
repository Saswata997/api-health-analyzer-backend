import tls from "node:tls";
import type { SslResult } from "../../shared/types/health-check.types";
import type { UrlValidator } from "../security/url-validator.service";

export class SslCertificateService {
  constructor(private readonly urlValidator: UrlValidator) {}

  async inspect(url: URL): Promise<SslResult> {
    if (url.protocol !== "https:") {
      return { valid: false, error: "SSL inspection requires HTTPS" };
    }

    return new Promise((resolve) => {
      let settled = false;

      const socket = tls.connect(
        {
          host: url.hostname,
          port: url.port ? Number(url.port) : 443,
          servername: url.hostname,
          lookup: this.urlValidator.createSafeLookup(),
          rejectUnauthorized: false
        },
        () => {
          if (settled) return;
          settled = true;

          const certificate = socket.getPeerCertificate();
          const validTo = certificate.valid_to ? new Date(certificate.valid_to) : undefined;

          resolve({
            valid: socket.authorized,
            issuer: stringifyCertificateField(certificate.issuer?.O),
            subject: stringifyCertificateField(certificate.subject?.CN),
            validFrom: certificate.valid_from ? new Date(certificate.valid_from) : undefined,
            validTo,
            daysRemaining: validTo ? Math.ceil((validTo.getTime() - Date.now()) / 86_400_000) : undefined,
            protocol: socket.getProtocol() ?? undefined,
            error: socket.authorizationError ? String(socket.authorizationError) : undefined
          });

          socket.end();
        }
      );

      socket.setTimeout(10_000, () => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve({ valid: false, error: "SSL inspection timed out" });
      });

      socket.on("error", (error) => {
        if (settled) return;
        settled = true;
        resolve({ valid: false, error: error.message });
      });
    });
  }
}

const stringifyCertificateField = (value?: string | string[]): string | undefined => {
  return Array.isArray(value) ? value.join(", ") : value;
};
