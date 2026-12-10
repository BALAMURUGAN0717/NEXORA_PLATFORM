from datetime import time, timedelta
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify

from bookings.models import (
    AvailabilitySlot,
    Booking,
    BookingItem,
    BookingStatusHistory,
    EventDetail,
    Vehicle,
)
from customers.models import CustomerProfile, Wishlist
from deliveries.models import DeliveryShipment, TrackingEvent
from notifications.models import Notification
from payments.models import Coupon, Payment
from providers.models import ProviderProfile
from reviews.models import Review
from services.models import Offer, ProviderService, Service, ServiceCategory, ServicePackage
from support.models import FAQ, SupportTicket

User = get_user_model()


CATEGORIES = [
    {
        'name': 'Home Services',
        'slug': 'home-services',
        'module_type': 'home',
        'tagline': 'Trusted technicians for repairs, maintenance & deep cleaning.',
        'description': 'Verified electricians, HVAC specialists, plumbers, carpenters, pest experts, painters, and deep-cleaning teams ready at your doorstep.',
        'icon': 'bi-house-gear',
        'image_url': 'https://images.unsplash.com/photo-1581578017093-cd30fce4eeb7?auto=format&fit=crop&w=1000&q=80',
        'accent_color': '#1D4ED8',
        'display_order': 1,
    },
    {
        'name': 'Vehicle Services',
        'slug': 'vehicle-services',
        'module_type': 'vehicle',
        'tagline': 'Certified garages, mobile washing & 24/7 roadside care.',
        'description': 'Periodic maintenance, diagnostics, detailing, tyre/battery care, and emergency roadside support for bikes, cars, and EVs.',
        'icon': 'bi-car-front',
        'image_url': 'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=1000&q=80',
        'accent_color': '#0F766E',
        'display_order': 2,
    },
    {
        'name': 'Event Services',
        'slug': 'event-services',
        'module_type': 'event',
        'tagline': 'Bespoke celebrations, decor, catering & cinema-grade coverage.',
        'description': 'End-to-end event orchestration for weddings, birthdays, corporate galas, DJ/sound setups, stage design, and culinary catering.',
        'icon': 'bi-stars',
        'image_url': 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1000&q=80',
        'accent_color': '#7C3AED',
        'display_order': 3,
    },
    {
        'name': 'Delivery Services',
        'slug': 'delivery-services',
        'module_type': 'delivery',
        'tagline': 'Fast local parcel, grocery, document & same-day dispatch.',
        'description': 'Reliable point-to-point parcel pickup, express courier, scheduled drops, and milestone-tracked business logistics.',
        'icon': 'bi-box-seam',
        'image_url': 'https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?auto=format&fit=crop&w=1000&q=80',
        'accent_color': '#EA580C',
        'display_order': 4,
    },
    {
        'name': 'Beauty Services',
        'slug': 'beauty-services',
        'module_type': 'beauty',
        'tagline': 'Curated salons, bridal artists, spa rituals & grooming.',
        'description': 'Book top-rated stylists, skin specialists, nail technicians, bridal makeup artists, and rejuvenating spa sessions.',
        'icon': 'bi-gem',
        'image_url': 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1000&q=80',
        'accent_color': '#BE185D',
        'display_order': 5,
    },
]

# 66 distinct services across all 5 categories, each with a unique verified HTTP 200 image URL
SERVICES_DATA = {
    'home': [
        ('AC Repair', '79.00', 60, True, 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=900&q=80', 'Gas top-up, compressor diagnostics, airflow calibration & leak sealing.'),
        ('AC Installation', '149.00', 120, False, 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?auto=format&fit=crop&w=900&q=80', 'Precision split or window AC mounting, copper piping & vacuum pressure testing.'),
        ('AC Maintenance', '59.00', 60, False, 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=900&q=80', 'Seasonal coil foam jet cleaning, filter sanitization & cooling efficiency check.'),
        ('Electrician', '55.00', 60, True, 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=900&q=80', 'Switchboard upgrades, circuit troubleshooting, smart lighting & inverter setup.'),
        ('Plumbing', '65.00', 60, True, 'https://images.unsplash.com/photo-1585704032915-c3400ca199e7?auto=format&fit=crop&w=900&q=80', 'Leak detection, mixer installation, drain unclogging & pressure valve repair.'),
        ('Deep Cleaning', '129.00', 180, True, 'https://images.unsplash.com/photo-1527515637462-cff94eecc1ac?auto=format&fit=crop&w=900&q=80', 'Hospital-grade steam sanitization for living rooms, bedrooms, kitchens & floors.'),
        ('Home Painting', '299.00', 360, False, 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=900&q=80', 'Low-VOC interior/exterior wall prep, primer coat & smooth roller finish.'),
        ('Carpenter', '69.00', 90, False, 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=900&q=80', 'Custom shelving, hinge repair, door alignment & modular furniture assembly.'),
        ('Pest Control', '89.00', 90, False, 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=900&q=80', 'Odorless gel & herbal barrier treatment for ants, cockroaches, and termites.'),
        ('Refrigerator Repair', '75.00', 75, False, 'https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?auto=format&fit=crop&w=900&q=80', 'Thermostat replacement, compressor relay service & freezer frost diagnostics.'),
        ('Washing Machine Repair', '69.00', 75, False, 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=900&q=80', 'Drum bearing service, drain pump clearing & front/top-load PCB repair.'),
        ('Water Purifier Service', '49.00', 45, False, 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=900&q=80', 'RO membrane replacement, TDS calibration, UV lamp & sediment filter care.'),
        ('Water Tank Cleaning', '99.00', 120, False, 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=900&q=80', 'Mechanized sludge dewatering, high-pressure scrub & UV tank disinfection.'),
        ('Sofa Cleaning', '79.00', 90, False, 'https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=900&q=80', 'Dry-foam extraction, allergen vacuuming & fabric stain removal for 3-5 seaters.'),
        ('Bathroom Cleaning', '49.00', 60, False, 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=900&q=80', 'Hard-water descaling, tile grout scrubbing, mirror polish & fixture sanitizing.'),
        ('Kitchen Cleaning', '85.00', 120, False, 'https://images.unsplash.com/photo-1556909212-d5b604d0c90d?auto=format&fit=crop&w=900&q=80', 'Chimney degreasing, cabinet wipe-down, backsplash & sink sterilization.'),
        ('Appliance Installation', '65.00', 60, False, 'https://images.unsplash.com/photo-1584622781564-1d987f7333c1?auto=format&fit=crop&w=900&q=80', 'Safe mounting & plumbing/electrical setup for dishwashers, ovens & dryers.'),
    ],
    'vehicle': [
        ('Car Service', '139.00', 150, True, 'https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=900&q=80', '40-point periodic maintenance, oil & filter replacement, fluid top-up & OBD scan.'),
        ('Bike Service', '49.00', 90, False, 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=900&q=80', 'Synthetic oil change, chain tensioning, brake pad check & 25-point inspection.'),
        ('Car Repair', '169.00', 180, False, 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=900&q=80', 'Engine diagnostics, brake rotor service, AC cooling repair & suspension work.'),
        ('Bike Repair', '59.00', 90, False, 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=900&q=80', 'Clutch overhaul, electrical diagnostics, suspension tuning & carburetor service.'),
        ('Car Washing', '35.00', 45, True, 'https://images.unsplash.com/photo-1520340356584-f9917d1eea6f?auto=format&fit=crop&w=900&q=80', 'pH-neutral snow foam wash, underbody rinse, vacuuming & glass polish.'),
        ('Bike Washing', '19.00', 30, False, 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=80', 'Foam pressure rinse, degreased chain wash, chrome shine & microfiber dry.'),
        ('Vehicle Detailing', '199.00', 240, False, 'https://images.unsplash.com/photo-1607860108855-64acf2078ed9?auto=format&fit=crop&w=900&q=80', 'Multi-stage paint correction, ceramic shield coating & deep leather conditioning.'),
        ('Interior Cleaning', '69.00', 90, False, 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=80', 'Upholstery steam extraction, dashboard UV dressing & cabin odor neutralization.'),
        ('Exterior Cleaning', '55.00', 60, False, 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=900&q=80', 'Clay-bar decontamination, tar removal, wax sealant & alloy wheel polish.'),
        ('Oil Change', '59.00', 45, False, 'https://images.unsplash.com/photo-1615906655593-ad0386982a0f?auto=format&fit=crop&w=900&q=80', 'Full synthetic motor oil drain, OEM filter replacement & multi-fluid check.'),
        ('Battery Service', '89.00', 45, False, 'https://images.unsplash.com/photo-1530046339160-ce3e530c7d2f?auto=format&fit=crop&w=900&q=80', 'Alternator voltage test, terminal cleaning & doorstep battery replacement.'),
        ('Tyre Replacement', '115.00', 60, False, 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=900&q=80', 'All-season tyre fitting, computerized wheel balancing & nitrogen inflation.'),
        ('Vehicle Inspection', '65.00', 60, False, 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=900&q=80', 'Pre-purchase 120-point mechanical, paint-depth & OBD diagnostic report.'),
        ('Roadside Assistance', '75.00', 45, False, 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=900&q=80', 'Emergency jump-start, flat tire change, fuel delivery & flatbed towing dispatch.'),
    ],
    'event': [
        ('Birthday Decoration', '249.00', 180, True, 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=900&q=80', 'Custom balloon arches, neon backdrops, themed table styling & lighting.'),
        ('Wedding Planning', '1499.00', 480, True, 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80', 'Full-scale vendor curation, guest logistics, decor direction & day-of coordination.'),
        ('Photography', '399.00', 240, True, 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80', 'Editorial candid & portrait event photography with color-graded digital gallery.'),
        ('Videography', '549.00', 300, False, 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=900&q=80', '4K multi-cam highlight film, drone establishing shots & licensed soundtrack.'),
        ('Catering', '699.00', 300, False, 'https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=900&q=80', 'Curated multi-cuisine buffet menus, live stations & uniformed hospitality staff.'),
        ('DJ Services', '349.00', 240, False, 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=900&q=80', 'Club-grade console, wireless mics, curated playlists & live crowd mixing.'),
        ('Stage Decoration', '449.00', 240, False, 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=900&q=80', 'Floral trusses, LED wash lighting, bespoke backdrops & runway staging.'),
        ('Event Management', '899.00', 420, False, 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=900&q=80', 'End-to-end vendor scheduling, guest check-in & on-site production control.'),
        ('Wedding Photography', '999.00', 480, False, 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=900&q=80', 'Two-photographer full ceremony coverage, fine-art album & online gallery.'),
        ('Pre-Wedding Photography', '449.00', 240, False, 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=900&q=80', 'Scenic outdoor couple editorial shoot with styling guidance & 60 retouched stills.'),
        ('Corporate Events', '1199.00', 420, False, 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=900&q=80', 'Conferences, product launches, keynote staging & executive hospitality.'),
        ('Party Planning', '329.00', 240, False, 'https://images.unsplash.com/photo-1527529482837-4698179dc6ce?auto=format&fit=crop&w=900&q=80', 'Themed private parties, lounge seating, bar staffing & entertainment curation.'),
        ('Floral Decoration', '379.00', 180, False, 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=900&q=80', 'Fresh seasonal floral arches, table centerpieces & aisle installations.'),
        ('Sound and Lighting', '499.00', 300, False, 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=900&q=80', 'Line-array PA audio, moving-head spotlights, DMX truss & ambient uplighting.'),
    ],
    'delivery': [
        ('Local Parcel Delivery', '12.00', 60, True, 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=900&q=80', 'Door-to-door intra-city parcel delivery with milestone status notifications.'),
        ('Same-Day Delivery', '22.00', 120, True, 'https://images.unsplash.com/photo-1580674285054-bed31e145f59?auto=format&fit=crop&w=900&q=80', 'Priority express dispatch guaranteed within the same calendar day.'),
        ('Document Delivery', '9.50', 45, False, 'https://images.unsplash.com/photo-1568234928966-359c35dd8327?auto=format&fit=crop&w=900&q=80', 'Tamper-evident envelope transit for contracts, legal & financial records.'),
        ('Package Pickup', '14.00', 60, False, 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=900&q=80', 'Scheduled courier collection from home, warehouse, or retail storefront.'),
        ('Business Delivery', '28.00', 180, False, 'https://images.unsplash.com/photo-1553413077-190dd305871c?auto=format&fit=crop&w=900&q=80', 'Multi-stop commercial courier runs for e-commerce and B2B fulfillment.'),
        ('Express Delivery', '26.00', 90, False, 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=900&q=80', 'Rapid dedicated point-to-point courier dispatch with priority hub routing.'),
        ('Grocery Delivery', '11.00', 45, False, 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=80', 'Temperature-safe fresh produce & pantry pickup delivered to your doorstep.'),
        ('Scheduled Delivery', '15.00', 90, False, 'https://images.unsplash.com/photo-1565793298595-6a879b1d9492?auto=format&fit=crop&w=900&q=80', 'Choose an exact future date and delivery window with recipient verification.'),
    ],
    'beauty': [
        ('Haircut', '39.00', 45, True, 'https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=900&q=80', 'Precision consultation cut, wash, scalp massage & signature blow-dry.'),
        ('Hair Styling', '59.00', 60, False, 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=900&q=80', 'Runway waves, structured updos, keratin finish & heat-protectant care.'),
        ('Facial', '79.00', 60, True, 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=900&q=80', 'Hydra-glow botanical cleansing, ultrasonic exfoliation & LED therapy.'),
        ('Makeup', '119.00', 75, False, 'https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=900&q=80', 'HD airbrush or soft-glam editorial makeup tailored to your skin tone.'),
        ('Bridal Makeup', '349.00', 180, True, 'https://images.unsplash.com/photo-1519699047748-de8e457a634e?auto=format&fit=crop&w=900&q=80', 'Luxury bridal look with trial session, lash styling, draping & touch-up kit.'),
        ('Spa', '129.00', 90, False, 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=900&q=80', 'Aromatherapy deep-tissue massage, hot stones & calming herbal steam.'),
        ('Salon Packages', '179.00', 150, False, 'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=900&q=80', 'Complete glow bundle combining haircut, facial, manicure & hair spa.'),
        ('Grooming', '49.00', 50, False, 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=900&q=80', 'Classic beard sculpting, hot-towel shave, fade haircut & charcoal mask.'),
        ('Manicure', '35.00', 45, False, 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=900&q=80', 'Cuticle care, exfoliation, hand massage & gel or classic lacquer finish.'),
        ('Pedicure', '45.00', 60, False, 'https://images.unsplash.com/photo-1519014816548-bf5fe059798b?auto=format&fit=crop&w=900&q=80', 'Warm mineral foot soak, heel buffing, hydration mask & nail polish.'),
        ('Hair Treatment', '109.00', 90, False, 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=80', 'Deep keratin smoothing, bond-repair mask & nourishing scalp therapy.'),
        ('Skin Care', '89.00', 60, False, 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=80', 'Customized vitamin-C brightening peel, pore purification & barrier serum.'),
        ('Party Makeup', '149.00', 90, False, 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=900&q=80', 'Long-wear evening glam, contouring, eye shimmer & hair setting.'),
    ],
}


class Command(BaseCommand):
    help = 'Idempotently seed NEXORA database with 5 categories, 66 services, providers, demo users & sample records.'

    @transaction.atomic
    def handle(self, *args, **options):
        self.stdout.write('Seeding NEXORA data...')

        # 1. Demo Users (preserve existing customized accounts; ensure demo credentials exist)
        admin_user, admin_created = User.objects.get_or_create(
            email='admin@nexora.com',
            defaults={
                'username': 'nexora_admin',
                'first_name': 'Elena',
                'last_name': 'Vance',
                'role': User.Role.ADMIN,
                'phone': '+1-555-0100',
                'is_staff': True,
                'is_superuser': True,
                'is_email_verified': True,
            },
        )
        if admin_created:
            admin_user.set_password('NexoraAdmin@123')
            admin_user.save()

        customer_user, cust_created = User.objects.get_or_create(
            email='customer@nexora.com',
            defaults={
                'username': 'alex_mercer',
                'first_name': 'Alex',
                'last_name': 'Mercer',
                'role': User.Role.CUSTOMER,
                'phone': '+1-555-0142',
                'is_email_verified': True,
            },
        )
        if cust_created:
            customer_user.set_password('NexoraUser@123')
            customer_user.save()

        CustomerProfile.objects.get_or_create(
            user=customer_user,
            defaults={
                'default_address': '420 Lexington Ave, Suite 14B',
                'city': 'New York',
                'state': 'NY',
                'postal_code': '10170',
                'loyalty_points': 240,
            },
        )

        # 2. Categories & 66 Services
        cat_map = {}
        service_map = {}
        for cdata in CATEGORIES:
            cat, _ = ServiceCategory.objects.update_or_create(
                module_type=cdata['module_type'],
                defaults=cdata,
            )
            cat_map[cdata['module_type']] = cat

            for idx, (name, price, duration, popular, img, desc) in enumerate(SERVICES_DATA[cdata['module_type']]):
                svc, _ = Service.objects.update_or_create(
                    slug=slugify(name),
                    defaults={
                        'category': cat,
                        'name': name,
                        'short_description': desc[:160],
                        'description': f'{desc} Backed by NEXORA service warranty, upfront pricing, and vetted specialists.',
                        'base_price': Decimal(price),
                        'duration_minutes': duration,
                        'image_url': img,
                        'highlights': [
                            'Verified NEXORA specialists',
                            'Transparent upfront pricing',
                            '30-day service assurance',
                        ],
                        'is_popular': popular,
                        'is_active': True,
                        'average_rating': Decimal('4.85') if popular else Decimal('4.72'),
                        'total_bookings': 45 + idx * 7 if popular else 16 + idx * 3,
                    },
                )
                service_map[svc.slug] = svc

                ServicePackage.objects.update_or_create(
                    service=svc,
                    name='Essential Care',
                    defaults={
                        'description': f'Standard {name} session with full inspection checklist.',
                        'price': Decimal(price),
                        'discount_percent': Decimal('0.00'),
                        'features': ['Certified specialist', 'Standard toolkit', 'Digital receipt'],
                        'duration_minutes': duration,
                        'is_popular': False,
                    },
                )
                ServicePackage.objects.update_or_create(
                    service=svc,
                    name='NEXORA Signature',
                    defaults={
                        'description': f'Priority {name} package with extended warranty & premium consumables.',
                        'price': (Decimal(price) * Decimal('1.35')).quantize(Decimal('0.01')),
                        'discount_percent': Decimal('10.00'),
                        'features': ['Senior master specialist', 'Priority slot', '90-day extended guarantee'],
                        'duration_minutes': duration + 30,
                        'is_popular': True,
                    },
                )

        # 3. Providers (one approved per module + one under_review)
        provider_specs = [
            ('provider@nexora.com', 'nexora_homepro', 'Marcus', 'Sterling', 'Apex Home Engineering', 'New York', 'NY', 'home', True, 'approved', 9, '4.92'),
            ('autohub@nexora.com', 'nexora_autohub', 'Devon', 'Kerr', 'Precision Auto & EV Lab', 'Austin', 'TX', 'vehicle', True, 'approved', 11, '4.88'),
            ('lumiere@nexora.com', 'nexora_events', 'Clara', 'Beaumont', 'Lumiere Bespoke Events', 'San Francisco', 'CA', 'event', True, 'approved', 8, '4.95'),
            ('swiftdispatch@nexora.com', 'nexora_dispatch', 'Tariq', 'Alvarez', 'SwiftLine Urban Courier', 'New York', 'NY', 'delivery', True, 'approved', 6, '4.84'),
            ('atelier@nexora.com', 'nexora_beauty', 'Sienna', 'Laurent', 'Atelier Glow & Spa', 'Chicago', 'IL', 'beauty', True, 'approved', 10, '4.91'),
            ('pendingpro@nexora.com', 'nexora_pending', 'Jordan', 'Blake', 'Metro Fix & Paint Co.', 'Seattle', 'WA', 'home', False, 'under_review', 4, '0.00'),
        ]

        provider_profiles = {}
        for email, uname, fname, lname, bname, city, state, mod, featured, vstatus, exp, rating in provider_specs:
            puser, pcreated = User.objects.get_or_create(
                email=email,
                defaults={
                    'username': uname,
                    'first_name': fname,
                    'last_name': lname,
                    'role': User.Role.PROVIDER,
                    'phone': '+1-555-0188',
                    'is_email_verified': True,
                },
            )
            if pcreated:
                puser.set_password('NexoraPro@123')
                puser.save()

            profile, _ = ProviderProfile.objects.update_or_create(
                user=puser,
                defaults={
                    'business_name': bname,
                    'bio': f'{bname} delivers certified {mod} solutions across {city} with transparent pricing and verified technicians.',
                    'experience_years': exp,
                    'city': city,
                    'state': state,
                    'service_area': f'{city} Metro & Surrounding Suburbs',
                    'address': f'100 Main Commerce Plaza, {city}, {state}',
                    'verification_status': vstatus,
                    'is_featured': featured,
                    'average_rating': Decimal(rating),
                    'total_reviews': 24 if vstatus == 'approved' else 0,
                    'total_completed_jobs': 68 if vstatus == 'approved' else 0,
                    'verified_at': timezone.now() if vstatus == 'approved' else None,
                },
            )
            provider_profiles[mod if vstatus == 'approved' else 'pending'] = profile

            if vstatus == 'approved':
                for svc in Service.objects.filter(category=cat_map[mod]):
                    ProviderService.objects.update_or_create(
                        provider=profile,
                        service=svc,
                        defaults={
                            'custom_price': svc.base_price,
                            'custom_description': f'Provided by {bname} with verified equipment.',
                            'is_available': True,
                        },
                    )
                today = timezone.localdate()
                slot_windows = [
                    (time(9, 0), time(10, 30)),
                    (time(11, 0), time(12, 30)),
                    (time(14, 0), time(15, 30)),
                    (time(16, 30), time(18, 0)),
                ]
                for day_offset in range(0, 7):
                    slot_date = today + timedelta(days=day_offset)
                    for st, et in slot_windows:
                        AvailabilitySlot.objects.get_or_create(
                            provider=profile,
                            date=slot_date,
                            start_time=st,
                            end_time=et,
                            defaults={'is_available': True, 'is_booked': False, 'max_capacity': 1},
                        )

        # 4. Coupons & Offers
        coupons_data = [
            ('NEXORA15', '15% off across any service category', 'percent', '15.00', '40.00', '50.00', None),
            ('HOME20', '$20 instant savings on Home Services', 'fixed', '20.00', '70.00', None, cat_map['home']),
            ('GLOW10', '10% off Beauty & Spa appointments', 'percent', '10.00', '35.00', '30.00', cat_map['beauty']),
            ('FIRST50', '$50 off Event Services packages', 'fixed', '50.00', '200.00', None, cat_map['event']),
        ]
        for code, desc, dtype, dval, min_amt, max_amt, cat in coupons_data:
            Coupon.objects.update_or_create(
                code=code,
                defaults={
                    'description': desc,
                    'discount_type': dtype,
                    'discount_value': Decimal(dval),
                    'min_order_amount': Decimal(min_amt),
                    'max_discount_amount': Decimal(max_amt) if max_amt else None,
                    'category': cat,
                    'valid_until': timezone.now() + timedelta(days=120),
                    'is_active': True,
                },
            )

        offers_data = [
            ('15% Off First Multi-Service Booking', 'Apply code NEXORA15 at checkout on orders above $40.', 'WELCOME OFFER', 'NEXORA15', '15% OFF', None),
            ('$20 Off Home Maintenance & AC Care', 'Save instantly on AC Repair, Plumbing, or Electrician visits.', 'SEASONAL', 'HOME20', '$20 OFF', cat_map['home']),
            ('Luxury Spa & Bridal Glow Week', 'Enjoy 10% savings on Facial, Spa, and Bridal packages.', 'BEAUTY SPECIAL', 'GLOW10', '10% OFF', cat_map['beauty']),
        ]
        for title, sub, badge, code, dlabel, cat in offers_data:
            Offer.objects.update_or_create(
                title=title,
                defaults={
                    'subtitle': sub,
                    'badge_text': badge,
                    'coupon_code': code,
                    'discount_label': dlabel,
                    'category': cat,
                    'valid_until': timezone.localdate() + timedelta(days=90),
                    'is_active': True,
                },
            )

        # 5. FAQs
        faqs_data = [
            ('How does NEXORA verify service providers?', 'Every provider undergoes identity verification, business credential review, and admin approval before appearing in public search or accepting bookings.', 'Trust & Safety', 1),
            ('Can I reschedule or cancel an active booking?', 'Yes. Pending and confirmed bookings can be cancelled or rescheduled directly from your Customer Dashboard before work starts.', 'Bookings', 2),
            ('How does NEXORA delivery tracking work?', 'Our delivery module uses backend-simulated milestone tracking (Order Confirmed through Delivered) updated by dispatch teams—not live GPS tracking.', 'Delivery', 3),
            ('Are online payments secure?', 'Yes. NEXORA never stores card numbers. Online transactions are verified server-side via cryptographic signature checks, or run in clearly labeled test simulation mode when no live gateway keys are configured.', 'Payments', 4),
            ('How do providers join NEXORA?', 'Register via the Provider Registration page, upload your license or certification documents, and once approved by an admin, publish your services and availability slots.', 'Providers', 5),
        ]
        for q, a, cat_label, order in faqs_data:
            FAQ.objects.update_or_create(
                question=q,
                defaults={'answer': a, 'category': cat_label, 'display_order': order, 'is_active': True},
            )

        # 6. Initial Sample Bookings, Reviews & Delivery Tracking (only when empty)
        if not Booking.objects.exists():
            today = timezone.localdate()
            home_svc = service_map['ac-repair']
            home_prov = provider_profiles['home']
            b1 = Booking.objects.create(
                booking_reference='NX-SEED-HOME01',
                customer=customer_user,
                provider=home_prov,
                service=home_svc,
                booking_date=today - timedelta(days=5),
                start_time=time(11, 0),
                end_time=time(12, 30),
                status=Booking.Status.COMPLETED,
                service_address='420 Lexington Ave, Suite 14B',
                city='New York',
                postal_code='10170',
                subtotal=Decimal('79.00'),
                discount_amount=Decimal('0.00'),
                tax_amount=Decimal('6.32'),
                total_amount=Decimal('85.32'),
                payment_method=Booking.PaymentMethod.ONLINE,
            )
            BookingItem.objects.create(booking=b1, service=home_svc, title='AC Repair', quantity=1, unit_price=Decimal('79.00'), total_price=Decimal('79.00'))
            BookingStatusHistory.objects.create(booking=b1, old_status='', new_status='pending', changed_by=customer_user, notes='Booking created.')
            BookingStatusHistory.objects.create(booking=b1, old_status='pending', new_status='completed', changed_by=home_prov.user, notes='Service completed and verified.')
            Payment.objects.create(
                booking=b1,
                customer=customer_user,
                transaction_reference='TXN-SEEDHOME01',
                payment_method=Payment.PaymentMethod.ONLINE,
                payment_mode=Payment.PaymentMode.SIMULATION_TEST,
                amount=Decimal('85.32'),
                status=Payment.Status.PAID,
                verified_at=timezone.now() - timedelta(days=5),
                receipt_number='RCP-SEED0001',
            )
            Review.objects.create(
                booking=b1,
                customer=customer_user,
                provider=home_prov,
                service=home_svc,
                rating=5,
                title='Punctual & spotless AC tune-up',
                comment='Technician arrived right on time, diagnosed the refrigerant leak quickly, and left zero mess.',
                is_verified_booking=True,
                is_published=True,
            )

            veh_svc = service_map['car-service']
            veh_prov = provider_profiles['vehicle']
            b2 = Booking.objects.create(
                booking_reference='NX-SEED-VEH002',
                customer=customer_user,
                provider=veh_prov,
                service=veh_svc,
                booking_date=today + timedelta(days=1),
                start_time=time(9, 0),
                end_time=time(10, 30),
                status=Booking.Status.CONFIRMED,
                service_address='Precision Auto Hub Bay 3, Austin',
                city='Austin',
                subtotal=Decimal('139.00'),
                discount_amount=Decimal('0.00'),
                tax_amount=Decimal('11.12'),
                total_amount=Decimal('150.12'),
                payment_method=Booking.PaymentMethod.CASH_ON_SERVICE,
            )
            BookingItem.objects.create(booking=b2, service=veh_svc, title='Car Service', quantity=1, unit_price=Decimal('139.00'), total_price=Decimal('139.00'))
            BookingStatusHistory.objects.create(booking=b2, old_status='', new_status='confirmed', changed_by=veh_prov.user, notes='Bay reserved.')
            Vehicle.objects.create(
                booking=b2,
                customer=customer_user,
                vehicle_type=Vehicle.VehicleType.CAR,
                make='Toyota',
                model='Camry Hybrid',
                year=2023,
                registration_number='NY-NX-4821',
                fuel_type='Hybrid',
                service_center_name=veh_prov.business_name,
                service_progress=Vehicle.ServiceProgress.INSPECTION,
                estimated_cost=Decimal('150.12'),
            )
            Payment.objects.create(
                booking=b2,
                customer=customer_user,
                transaction_reference='TXN-SEEDVEH002',
                payment_method=Payment.PaymentMethod.CASH_ON_SERVICE,
                payment_mode=Payment.PaymentMode.CASH,
                amount=Decimal('150.12'),
                status=Payment.Status.PENDING,
            )

            evt_svc = service_map['birthday-decoration']
            evt_prov = provider_profiles['event']
            b3 = Booking.objects.create(
                booking_reference='NX-SEED-EVT003',
                customer=customer_user,
                provider=evt_prov,
                service=evt_svc,
                booking_date=today + timedelta(days=14),
                start_time=time(14, 0),
                end_time=time(17, 0),
                status=Booking.Status.PENDING,
                service_address='Skyline Terrace, San Francisco',
                city='San Francisco',
                subtotal=Decimal('249.00'),
                discount_amount=Decimal('0.00'),
                tax_amount=Decimal('19.92'),
                total_amount=Decimal('268.92'),
                payment_method=Booking.PaymentMethod.ONLINE,
            )
            BookingItem.objects.create(booking=b3, service=evt_svc, title='Birthday Decoration', quantity=1, unit_price=Decimal('249.00'), total_price=Decimal('249.00'))
            EventDetail.objects.create(
                booking=b3,
                event_type='30th Milestone Birthday',
                event_date=today + timedelta(days=14),
                venue_name='Skyline Terrace Rooftop',
                venue_address='550 Market St, San Francisco',
                guest_count=65,
                estimated_budget=Decimal('1200.00'),
                custom_requirements='Navy and amber floral arch with custom LED signage.',
            )

            del_svc = service_map['same-day-delivery']
            del_prov = provider_profiles['delivery']
            b4 = Booking.objects.create(
                booking_reference='NX-SEED-DEL004',
                customer=customer_user,
                provider=del_prov,
                service=del_svc,
                booking_date=today,
                start_time=time(11, 0),
                end_time=time(12, 30),
                status=Booking.Status.IN_PROGRESS,
                service_address='420 Lexington Ave, New York',
                city='New York',
                subtotal=Decimal('22.00'),
                discount_amount=Decimal('0.00'),
                tax_amount=Decimal('1.76'),
                total_amount=Decimal('23.76'),
                payment_method=Booking.PaymentMethod.ONLINE,
            )
            BookingItem.objects.create(booking=b4, service=del_svc, title='Same-Day Delivery', quantity=1, unit_price=Decimal('22.00'), total_price=Decimal('22.00'))
            Payment.objects.create(
                booking=b4,
                customer=customer_user,
                transaction_reference='TXN-SEEDDEL004',
                payment_method=Payment.PaymentMethod.ONLINE,
                payment_mode=Payment.PaymentMode.SIMULATION_TEST,
                amount=Decimal('23.76'),
                status=Payment.Status.PAID,
                verified_at=timezone.now(),
                receipt_number='RCP-SEED0004',
            )
            shipment = DeliveryShipment.objects.create(
                booking=b4,
                customer=customer_user,
                tracking_id='NXD-DEMO2026',
                delivery_type=DeliveryShipment.DeliveryType.SAME_DAY,
                sender_name='Alex Mercer',
                sender_phone='+1-555-0142',
                pickup_address='420 Lexington Ave, Suite 14B',
                pickup_city='New York',
                receiver_name='Maya Lin',
                receiver_phone='+1-555-0199',
                delivery_address='88 Pine St, Financial District',
                delivery_city='New York',
                package_weight_kg=Decimal('2.40'),
                package_description='Signed architecture blueprints tube',
                delivery_charge=Decimal('23.76'),
                current_status=DeliveryShipment.TrackingStatus.IN_TRANSIT,
                estimated_delivery_date=today,
            )
            for st, loc, msg in [
                ('shipment_created', 'New York Hub', 'Order confirmed in NEXORA courier queue.'),
                ('pickup_scheduled', 'Midtown Manhattan', 'Courier assigned for morning collection.'),
                ('picked_up', '420 Lexington Ave', 'Package picked up and scanned from sender.'),
                ('in_transit', 'Lower Manhattan Sort Facility', 'Parcel in transit toward destination hub.'),
            ]:
                TrackingEvent.objects.create(
                    shipment=shipment,
                    status=st,
                    location=loc,
                    description=msg,
                    updated_by=del_prov.user,
                )

            Wishlist.objects.get_or_create(customer=customer_user, service=service_map['deep-cleaning'])
            Wishlist.objects.get_or_create(customer=customer_user, service=service_map['bridal-makeup'])

            SupportTicket.objects.create(
                user=customer_user,
                booking=b4,
                subject='Confirming recipient phone number for NXD-DEMO2026',
                category=SupportTicket.Category.DELIVERY,
                priority=SupportTicket.Priority.LOW,
                status=SupportTicket.Status.OPEN,
                description='Please ensure the courier calls the front desk upon arrival at 88 Pine St.',
            )
            Notification.objects.create(
                user=customer_user,
                notification_type=Notification.NotificationType.DELIVERY,
                title='Shipment NXD-DEMO2026 In Transit',
                message='Your package arrived at Lower Manhattan Sort Facility.',
                link='/delivery/track?id=NXD-DEMO2026',
            )
            Notification.objects.create(
                user=customer_user,
                notification_type=Notification.NotificationType.REMINDER,
                title='Upcoming Vehicle Appointment Tomorrow',
                message='Reminder: Car Service with Precision Auto & EV Lab tomorrow at 09:00 AM.',
                link='/customer/dashboard',
            )

        self.stdout.write(self.style.SUCCESS(
            f'NEXORA seed complete: {ServiceCategory.objects.count()} categories, {Service.objects.count()} services.'
        ))
