import type { UserDTO } from '@/@core/application/users/dtos/user.dto'
import type { UserSummaryDTO } from '@/@core/application/users/dtos/user.summary.dto'
import { ProjectPresenter } from './project'

export class UserPresenter {
  /** Full profile. Only for responses sent to the account owner. */
  static toHTTP(user: UserDTO) {
    return {
      ...UserPresenter.publicProfileToHTTP(user),
      email: user.email,
    }
  }

  static publicProfileToHTTP(user: UserDTO) {
    return {
      id: user.id.toString(),
      name: user.name,
      username: user.username,
      about: user.about,
      profileUrl: user.profileUrl,
      semester: user.semester,
      trails: user.trails,
      role: user.role,
      status: user.status,
      posts: user.posts.map(ProjectPresenter.summaryToHTTP),
      drafts: user.drafts.map(ProjectPresenter.summaryToHTTP),
    }
  }

  static summaryToHTTP(user: UserSummaryDTO) {
    return {
      id: user.id,
      name: user.name,
      username: user.username,
      about: user.about,
      profileUrl: user.profileUrl,
      semester: user.semester,
      trails: user.trails,
      role: user.role,
    }
  }
}
