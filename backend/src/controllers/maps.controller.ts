import type { NextFunction, Request, Response } from 'express';
import { mapsService } from '../services/maps.service';
import type {
  AutocompleteQuery,
  DriverLocationBody,
  NearbyDriversQuery,
  PlaceDetailsQuery,
  ReverseGeocodeQuery,
  RouteBody,
} from '../validations/maps.validation';

export const mapsController = {
  async autocomplete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as AutocompleteQuery;
      const data = await mapsService.autocomplete(query);
      res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  },

  async placeDetails(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as PlaceDetailsQuery;
      const data = await mapsService.getPlaceDetails(query.placeId);
      res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  },

  async reverseGeocode(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as ReverseGeocodeQuery;
      const data = await mapsService.reverseGeocode(query.lat, query.lng);
      res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  },

  async route(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as RouteBody;
      const data = await mapsService.computeRoute(body);
      res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  },

  async nearbyDrivers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as NearbyDriversQuery;
      const data = await mapsService.getNearbyDrivers(query);
      res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  },

  async updateDriverLocation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as DriverLocationBody;
      const driverId = req.auth!.userId;
      await mapsService.updateDriverLocation(driverId, body, { enforceThrottle: false });
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
};
