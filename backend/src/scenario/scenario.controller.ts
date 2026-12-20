import { Body, Controller, Get, Put } from '@nestjs/common';
import { ScenarioDto } from './scenario.dto';
import { ScenarioService } from './scenario.service';

@Controller('scenario')
export class ScenarioController {
  constructor(private readonly scenario: ScenarioService) {}

  @Get()
  get(): Promise<ScenarioDto> {
    return this.scenario.load();
  }

  @Put()
  put(@Body() body: ScenarioDto): Promise<ScenarioDto> {
    return this.scenario.save(body);
  }
}
