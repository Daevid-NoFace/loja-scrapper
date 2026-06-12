from .auchan import AuchanScraper
from .continente import ContinenteScraper
from .pingo_doce import PingoDoceScraper

SCRAPERS = {
    cls.store: cls
    for cls in (ContinenteScraper, AuchanScraper, PingoDoceScraper)
}
