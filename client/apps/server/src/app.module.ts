import { Module } from "@nestjs/common";
import { DemoController } from "./demo/demo.controller";
import { DemoService } from "./demo/demo.service";
import { InterviewController } from "./interview/interview.controller";
import { InterviewService } from "./interview/interview.service";

@Module({
  controllers: [DemoController, InterviewController],
  providers: [DemoService, InterviewService]
})
export class AppModule {}
