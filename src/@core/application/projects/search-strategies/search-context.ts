import type { ProjectDTO } from '../dtos/project.dto'
import type { ProjectsRepository } from '../repositories/projects-repository'
import { SearchAllStrategy } from './search-all-strategy'
import { SearchByAuthorStrategy } from './search-by-author-strategy'
import { SearchByMetadataStrategy } from './search-by-metadata-strategy'
import { SearchByProfessorStrategy } from './search-by-professor-strategy'
import { SearchByQueryStrategy } from './search-by-query-strategy'
import { SearchByTagsStrategy } from './search-by-tags-strategy'
import { SearchByTitleStrategy } from './search-by-title-strategy'
import type { SearchCriteria, SearchStrategy } from './search-strategy'

export class SearchContext {
  private readonly filters: SearchStrategy[]
  private readonly searchAll = new SearchAllStrategy()

  constructor() {
    this.filters = [
      new SearchByAuthorStrategy(),
      new SearchByTitleStrategy(),
      new SearchByProfessorStrategy(),
      new SearchByTagsStrategy(),
      new SearchByMetadataStrategy(),
      new SearchByQueryStrategy(),
    ]
  }

  /** Projects that match every filter present in the criteria. */
  async search(
    criteria: SearchCriteria,
    repository: ProjectsRepository,
  ): Promise<ProjectDTO[]> {
    const filters = this.filters.filter(filter => filter.canHandle(criteria))

    if (filters.length === 0) {
      return this.searchAll.search(criteria, repository)
    }

    const [projects, ...otherResults] = await Promise.all(
      filters.map(filter => filter.search(criteria, repository)),
    )
    const otherIds = otherResults.map(
      result => new Set(result.map(project => project.id)),
    )

    return projects.filter(project =>
      otherIds.every(ids => ids.has(project.id)),
    )
  }
}
