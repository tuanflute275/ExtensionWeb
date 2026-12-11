export type HttpStatusCategory =
  'informational' | 'success' | 'redirection' | 'client-error' | 'server-error';

export interface HttpStatusInfo {
  code: number;
  name: string;
  description: string;
}

/** Complete reference table covering every standard HTTP status code in common use (RFC 9110/9111/9238/WebDAV/etc). */
export const HTTP_STATUS_CODES: readonly HttpStatusInfo[] = [
  // 1xx — Informational
  {
    code: 100,
    name: 'Continue',
    description:
      'The server has received the request headers and the client should proceed to send the request body.',
  },
  {
    code: 101,
    name: 'Switching Protocols',
    description:
      'The requester has asked the server to switch protocols (e.g. to WebSocket) and the server has agreed to do so.',
  },
  {
    code: 102,
    name: 'Processing',
    description:
      'WebDAV: the server has received and is processing the request, but no response is available yet.',
  },
  {
    code: 103,
    name: 'Early Hints',
    description:
      'Used to return some response headers before the final HTTP message, typically so the client can start preloading resources while the server prepares the full response.',
  },

  // 2xx — Success
  {
    code: 200,
    name: 'OK',
    description:
      'The request has succeeded. The meaning of success depends on the HTTP method used.',
  },
  {
    code: 201,
    name: 'Created',
    description:
      'The request has succeeded and a new resource has been created as a result, usually returned after POST or PUT requests.',
  },
  {
    code: 202,
    name: 'Accepted',
    description:
      'The request has been received but not yet acted upon; it is non-committal and processing may happen asynchronously.',
  },
  {
    code: 203,
    name: 'Non-Authoritative Information',
    description:
      "The returned metadata isn't exactly the same as available from the origin server, but was collected from a local or third-party copy.",
  },
  {
    code: 204,
    name: 'No Content',
    description:
      'The server successfully processed the request but is not returning any content in the response body.',
  },
  {
    code: 205,
    name: 'Reset Content',
    description:
      'Tells the client to reset the document view that sent this request, e.g. to clear a form after submission.',
  },
  {
    code: 206,
    name: 'Partial Content',
    description:
      'Used with range requests; the server is delivering only part of the resource due to a Range header sent by the client.',
  },
  {
    code: 207,
    name: 'Multi-Status',
    description:
      'WebDAV: conveys information about multiple resources in situations where multiple status codes might be appropriate.',
  },
  {
    code: 208,
    name: 'Already Reported',
    description:
      'WebDAV: used inside a DAV binding element to avoid repeatedly enumerating the internal members of multiple bindings to the same collection.',
  },
  {
    code: 226,
    name: 'IM Used',
    description:
      'The server has fulfilled a request for the resource, and the response represents the result of one or more instance-manipulations applied to the current instance.',
  },

  // 3xx — Redirection
  {
    code: 300,
    name: 'Multiple Choices',
    description:
      'The request has more than one possible response; the user or user agent should choose one of them.',
  },
  {
    code: 301,
    name: 'Moved Permanently',
    description:
      'The URL of the requested resource has been changed permanently; the new URL is given in the Location header.',
  },
  {
    code: 302,
    name: 'Found',
    description:
      'The requested resource resides temporarily under a different URI. The client should keep using the original URI for future requests.',
  },
  {
    code: 303,
    name: 'See Other',
    description:
      'The server is directing the client to get the requested resource at another URI using a GET request, regardless of the original method.',
  },
  {
    code: 304,
    name: 'Not Modified',
    description:
      'Indicates the resource has not been modified since the version specified by the request headers (If-Modified-Since / If-None-Match); the client can use its cached copy.',
  },
  {
    code: 305,
    name: 'Use Proxy',
    description:
      'Deprecated. Indicated the requested resource had to be accessed through the proxy given in the response; dropped by most clients for security reasons.',
  },
  {
    code: 307,
    name: 'Temporary Redirect',
    description:
      'The server is directing the client to get the requested resource at another URI, using the same HTTP method as the original request.',
  },
  {
    code: 308,
    name: 'Permanent Redirect',
    description:
      'The resource has permanently moved to another URI, given by the Location header, and the client must reuse the same HTTP method for future requests.',
  },

  // 4xx — Client Error
  {
    code: 400,
    name: 'Bad Request',
    description:
      'The server cannot or will not process the request due to something perceived to be a client error (e.g. malformed syntax).',
  },
  {
    code: 401,
    name: 'Unauthorized',
    description:
      'The client must authenticate itself to get the requested response; the request lacks valid authentication credentials.',
  },
  {
    code: 402,
    name: 'Payment Required',
    description:
      'Reserved for future use. Originally intended for digital payment systems, and occasionally reused by APIs for rate-limiting or billing purposes.',
  },
  {
    code: 403,
    name: 'Forbidden',
    description:
      "The client's identity is known but it does not have access rights to the requested content.",
  },
  {
    code: 404,
    name: 'Not Found',
    description:
      'The server cannot find the requested resource; the endpoint may not exist or may be intentionally hidden.',
  },
  {
    code: 405,
    name: 'Method Not Allowed',
    description:
      'The request method is known by the server but is not supported by the target resource (e.g. DELETE on a read-only endpoint).',
  },
  {
    code: 406,
    name: 'Not Acceptable',
    description:
      "The server cannot produce a response matching the list of acceptable values defined in the request's proactive content negotiation headers (Accept, Accept-Language, ...).",
  },
  {
    code: 407,
    name: 'Proxy Authentication Required',
    description:
      'Similar to 401 Unauthorized, but authentication must be done by a proxy in front of the server.',
  },
  {
    code: 408,
    name: 'Request Timeout',
    description: 'The server timed out waiting for the request from the client.',
  },
  {
    code: 409,
    name: 'Conflict',
    description:
      'The request conflicts with the current state of the target resource, such as an edit conflict between concurrent updates.',
  },
  {
    code: 410,
    name: 'Gone',
    description:
      'The requested content has been permanently deleted from the server, with no forwarding address; unlike 404, this condition is expected to be permanent.',
  },
  {
    code: 411,
    name: 'Length Required',
    description:
      'The server refuses to accept the request without a defined Content-Length header.',
  },
  {
    code: 412,
    name: 'Precondition Failed',
    description:
      'The client indicated preconditions in its headers (e.g. If-Match) which the server does not meet.',
  },
  {
    code: 413,
    name: 'Payload Too Large',
    description:
      'The request entity is larger than the limits defined by the server; the server may close the connection or return a Retry-After header.',
  },
  {
    code: 414,
    name: 'URI Too Long',
    description:
      'The URI requested by the client is longer than the server is willing to interpret.',
  },
  {
    code: 415,
    name: 'Unsupported Media Type',
    description:
      'The media format of the requested data is not supported by the server, as indicated by the Content-Type header.',
  },
  {
    code: 416,
    name: 'Range Not Satisfiable',
    description:
      'The range specified by the Range header field in the request cannot be fulfilled; it may be outside the size of the target resource.',
  },
  {
    code: 417,
    name: 'Expectation Failed',
    description:
      "The expectation given in the request's Expect header could not be met by the server.",
  },
  {
    code: 418,
    name: "I'm a teapot",
    description:
      'A humorous status code originally defined in RFC 2324 as an April Fools joke (Hyper Text Coffee Pot Control Protocol); a server that is a teapot cannot brew coffee.',
  },
  {
    code: 421,
    name: 'Misdirected Request',
    description:
      'The request was directed at a server that is not able to produce a response, e.g. due to connection reuse against the wrong origin.',
  },
  {
    code: 422,
    name: 'Unprocessable Content',
    description:
      'WebDAV: the request was well-formed but was unable to be followed due to semantic errors, such as failed validation.',
  },
  {
    code: 423,
    name: 'Locked',
    description: 'WebDAV: the resource that is being accessed is locked.',
  },
  {
    code: 424,
    name: 'Failed Dependency',
    description: 'WebDAV: the request failed because it depended on another request that failed.',
  },
  {
    code: 425,
    name: 'Too Early',
    description:
      'Indicates that the server is unwilling to risk processing a request that might be replayed, typically for requests sent in TLS 0-RTT early data.',
  },
  {
    code: 426,
    name: 'Upgrade Required',
    description:
      'The server refuses to perform the request using the current protocol but might be willing to do so after the client upgrades to a different protocol (see the Upgrade header).',
  },
  {
    code: 428,
    name: 'Precondition Required',
    description:
      'The origin server requires the request to be conditional, intended to prevent the "lost update" problem.',
  },
  {
    code: 429,
    name: 'Too Many Requests',
    description:
      'The user has sent too many requests in a given amount of time ("rate limiting"); a Retry-After header may indicate how long to wait.',
  },
  {
    code: 431,
    name: 'Request Header Fields Too Large',
    description:
      'The server is unwilling to process the request because its header fields are too large.',
  },
  {
    code: 451,
    name: 'Unavailable For Legal Reasons',
    description:
      'The user requests a resource that cannot legally be provided, such as a web page censored by a government.',
  },

  // 5xx — Server Error
  {
    code: 500,
    name: 'Internal Server Error',
    description:
      'The server has encountered a situation it does not know how to handle; a generic catch-all error.',
  },
  {
    code: 501,
    name: 'Not Implemented',
    description:
      'The request method is not supported by the server and cannot be handled; the server does not recognize the request method.',
  },
  {
    code: 502,
    name: 'Bad Gateway',
    description:
      'The server, while acting as a gateway or proxy, received an invalid response from an upstream server it accessed while fulfilling the request.',
  },
  {
    code: 503,
    name: 'Service Unavailable',
    description:
      'The server is not ready to handle the request, often due to maintenance or being overloaded; typically a temporary condition.',
  },
  {
    code: 504,
    name: 'Gateway Timeout',
    description:
      'The server, while acting as a gateway or proxy, did not receive a timely response from the upstream server.',
  },
  {
    code: 505,
    name: 'HTTP Version Not Supported',
    description: 'The HTTP version used in the request is not supported by the server.',
  },
  {
    code: 506,
    name: 'Variant Also Negotiates',
    description:
      'The server has an internal configuration error: the chosen variant resource is configured to engage in transparent content negotiation itself, resulting in a circular reference.',
  },
  {
    code: 507,
    name: 'Insufficient Storage',
    description:
      'WebDAV: the server is unable to store the representation needed to complete the request.',
  },
  {
    code: 508,
    name: 'Loop Detected',
    description:
      'WebDAV: the server detected an infinite loop while processing a request with "Depth: infinity".',
  },
  {
    code: 510,
    name: 'Not Extended',
    description: 'Further extensions to the request are required for the server to fulfill it.',
  },
  {
    code: 511,
    name: 'Network Authentication Required',
    description:
      'The client needs to authenticate to gain network access, e.g. by agreeing to terms on a captive portal.',
  },
];

const CODE_LOOKUP: ReadonlyMap<number, HttpStatusInfo> = new Map(
  HTTP_STATUS_CODES.map((info) => [info.code, info]),
);

export const HTTP_STATUS_CODE_SET: ReadonlySet<number> = new Set(
  HTTP_STATUS_CODES.map((info) => info.code),
);

export function findStatusByCode(code: number): HttpStatusInfo | undefined {
  return CODE_LOOKUP.get(code);
}

/** Derives the RFC 9110 status class from the code's leading digit. Throws for numbers outside 1xx-5xx. */
export function getStatusCategory(code: number): HttpStatusCategory {
  const leadingDigit = Math.floor(code / 100);
  switch (leadingDigit) {
    case 1:
      return 'informational';
    case 2:
      return 'success';
    case 3:
      return 'redirection';
    case 4:
      return 'client-error';
    case 5:
      return 'server-error';
    default:
      throw new Error(`Not a valid HTTP status code: ${code}`);
  }
}
