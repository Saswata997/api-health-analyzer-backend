import { promises as dns } from "node:dns";
import { isIP } from "node:net";
import type { LookupFunction } from "node:net";
import { AppError } from "../../shared/errors/app-error";
import { ErrorCodes } from "../../shared/errors/error-codes";

type ResolvedAddress = {
  address: string;
  family: 4 | 6;
};

export class UrlValidator {
  async validate(urlValue: string): Promise<URL> {
    const url = this.parseUrl(urlValue);
    const hostname = normalizeHostname(url.hostname);

    this.assertSupportedProtocol(url);
    this.assertPublicHostname(hostname);

    if (isIP(hostname)) {
      this.assertPublicIp(hostname);
      return url;
    }

    const addresses = await this.resolveHostname(hostname);
    addresses.forEach(({ address }) => this.assertPublicIp(address));

    return url;
  }

  createSafeLookup(): LookupFunction {
    return (hostname, options, callback) => {
      const lookupCallback = typeof options === "function" ? options : callback;

      if (!lookupCallback) {
        throw new AppError("DNS lookup callback was not provided", 500, ErrorCodes.INTERNAL_SERVER_ERROR);
      }

      void this.resolveHostname(normalizeHostname(String(hostname)))
        .then((addresses) => {
          addresses.forEach(({ address }) => this.assertPublicIp(address));

          const selectedAddress = addresses[0];
          lookupCallback(null, selectedAddress.address, selectedAddress.family);
        })
        .catch((error) => {
          lookupCallback(error as NodeJS.ErrnoException, "", 4);
        });
    };
  }

  private parseUrl(urlValue: string): URL {
    try {
      return new URL(urlValue);
    } catch {
      throw new AppError("Endpoint URL is invalid", 400, ErrorCodes.UNSUPPORTED_URL);
    }
  }

  private assertSupportedProtocol(url: URL) {
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new AppError("Only HTTP and HTTPS endpoint URLs are supported", 400, ErrorCodes.UNSUPPORTED_URL);
    }

    if (url.username || url.password) {
      throw new AppError("Endpoint URLs must not include credentials", 400, ErrorCodes.UNSUPPORTED_URL);
    }
  }

  private assertPublicHostname(hostname: string) {
    if (!hostname) {
      throw new AppError("Endpoint URL must include a hostname", 400, ErrorCodes.UNSUPPORTED_URL);
    }

    const lowerHostname = hostname.toLowerCase();

    if (lowerHostname === "localhost" || lowerHostname.endsWith(".localhost")) {
      throw new AppError("Localhost endpoints are not allowed", 400, ErrorCodes.SSRF_BLOCKED);
    }
  }

  private async resolveHostname(hostname: string): Promise<ResolvedAddress[]> {
    try {
      const addresses = await dns.lookup(hostname, { all: true, verbatim: true });

      if (addresses.length === 0) {
        throw new AppError("Endpoint hostname did not resolve to an IP address", 400, ErrorCodes.UNSUPPORTED_URL);
      }

      return addresses.map((address) => ({
        address: address.address,
        family: address.family as 4 | 6
      }));
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError("Endpoint hostname could not be resolved", 400, ErrorCodes.UNSUPPORTED_URL);
    }
  }

  private assertPublicIp(address: string) {
    if (isPrivateOrSpecialIp(address)) {
      throw new AppError("Endpoint resolves to a private or restricted IP address", 400, ErrorCodes.SSRF_BLOCKED);
    }
  }
}

const normalizeHostname = (hostname: string) => hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();

const isPrivateOrSpecialIp = (address: string): boolean => {
  const ipVersion = isIP(address);

  if (ipVersion === 4) {
    return isPrivateOrSpecialIpv4(address);
  }

  if (ipVersion === 6) {
    return isPrivateOrSpecialIpv6(address);
  }

  return true;
};

const isPrivateOrSpecialIpv4 = (address: string): boolean => {
  const value = ipv4ToNumber(address);

  return [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.0.2.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["198.51.100.0", 24],
    ["192.88.99.0", 24],
    ["203.0.113.0", 24],
    ["224.0.0.0", 4],
    ["240.0.0.0", 4]
  ].some(([range, bits]) => isIpv4InCidr(value, ipv4ToNumber(String(range)), Number(bits)));
};

const ipv4ToNumber = (address: string): number => {
  return address.split(".").reduce((value, octet) => (value << 8) + Number(octet), 0) >>> 0;
};

const isIpv4InCidr = (value: number, range: number, bits: number): boolean => {
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;

  return (value & mask) === (range & mask);
};

const isPrivateOrSpecialIpv6 = (address: string): boolean => {
  const embeddedIpv4 = address.match(/(?::|^)(\d{1,3}(?:\.\d{1,3}){3})$/);

  if (embeddedIpv4) {
    return isPrivateOrSpecialIpv4(embeddedIpv4[1]);
  }

  const value = ipv6ToBigInt(address);

  return [
    ["::", 128],
    ["::1", 128],
    ["::", 96],
    ["::ffff:0:0", 96],
    ["64:ff9b::", 96],
    ["100::", 64],
    ["2001::", 23],
    ["2001:db8::", 32],
    ["2002::", 16],
    ["fc00::", 7],
    ["fe80::", 10],
    ["ff00::", 8]
  ].some(([range, bits]) => isIpv6InCidr(value, ipv6ToBigInt(String(range)), Number(bits)));
};

const ipv6ToBigInt = (address: string): bigint => {
  const normalizedAddress = address.toLowerCase();
  const [head, tail = ""] = normalizedAddress.split("::");
  const headParts = head ? head.split(":") : [];
  const tailParts = tail ? tail.split(":") : [];
  const missingParts = 8 - headParts.length - tailParts.length;
  const parts = [...headParts, ...Array(Math.max(missingParts, 0)).fill("0"), ...tailParts];

  return parts.reduce((value, part) => (value << 16n) + BigInt(parseInt(part || "0", 16)), 0n);
};

const isIpv6InCidr = (value: bigint, range: bigint, bits: number): boolean => {
  const mask = ((1n << BigInt(bits)) - 1n) << BigInt(128 - bits);

  return (value & mask) === (range & mask);
};
