import type { Request, Response } from 'express';
import { mapsService } from '../services/maps.service';
import type {
  AutocompleteQueryInput,
  PlaceDetailsQueryInput,
  ReverseGeocodeQueryInput,
  RouteBodyInput,
} from '../validations/maps.validation';

export const mapsController = {
  async autocomplete(req: Request, res: Response) {
    const query = req.query as unknown as AutocompleteQueryInput;
    const data = await mapsService.autocomplete(query);
    res.status(200).json(data);
  },

  async placeDetails(req: Request, res: Response) {
    const query = req.query as unknown as PlaceDetailsQueryInput;
    const data = await mapsService.placeDetails(query.placeId);
    res.status(200).json(data);
  },

  async reverseGeocode(req: Request, res: Response) {
    const query = req.query as unknown as ReverseGeocodeQueryInput;
    const data = await mapsService.reverseGeocode(query);
    res.status(200).json(data);
  },

  async route(req: Request, res: Response) {
    const body = req.body as RouteBodyInput;
    const data = await mapsService.route(body);
    res.status(200).json(data);
  },
};
