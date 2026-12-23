import { Injectable } from '@nestjs/common'
import { ThrottlerGuard } from '@nestjs/throttler'

interface VisitorRequest {
  ip?: string
  headers: Record<string, string | undefined>
}

@Injectable()
export class PasswordRecoveryThrottlerGuard extends ThrottlerGuard {
  /**
   * Render serves the API behind Cloudflare, which overwrites this header with
   * the visitor's address. Without it every visitor would share the proxy's IP.
   */
  protected getTracker(req: VisitorRequest): Promise<string> {
    return Promise.resolve(req.headers['cf-connecting-ip'] ?? req.ip ?? '')
  }
}
