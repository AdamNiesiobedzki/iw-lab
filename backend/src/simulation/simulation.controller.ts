import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { EXACT_LIMITS } from '../algorithms';
import { ScenarioDto } from '../scenario/scenario.dto';
import { SimulationResponse, SimulationService } from './simulation.service';

@Controller()
export class SimulationController {
  constructor(private readonly simulation: SimulationService) {}

  @Post('simulate')
  @HttpCode(200)
  simulate(@Body() body: ScenarioDto): Promise<SimulationResponse> {
    return this.simulation.simulate(body);
  }

  @Get('simulations')
  history() {
    return this.simulation.history();
  }

  @Get('limits')
  limits() {
    return { exact: EXACT_LIMITS };
  }
}
