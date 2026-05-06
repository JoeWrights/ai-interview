import { Controller, Get, NotFoundException, Param, Query } from "@nestjs/common";
import { InterviewService } from "./interview.service";

@Controller("api/interview")
export class InterviewController {
  constructor(private readonly interviewService: InterviewService) {}

  @Get("collections")
  getCollections(@Query("page") page?: string, @Query("pageSize") pageSize?: string) {
    const parsedPage = Number(page);
    const parsedPageSize = Number(pageSize);
    return this.interviewService.getCollections(parsedPage, parsedPageSize);
  }

  @Get("collections/:slug")
  getCollectionBySlug(@Param("slug") slug: string) {
    const collection = this.interviewService.getCollectionBySlug(slug);
    if (!collection) {
      throw new NotFoundException("collection not found");
    }
    return collection;
  }

  @Get("collections/:slug/answers")
  getAnswersBySlug(@Param("slug") slug: string) {
    const answers = this.interviewService.getAnswersBySlug(slug);
    if (!answers) {
      throw new NotFoundException("collection not found");
    }
    return { items: answers };
  }
}
