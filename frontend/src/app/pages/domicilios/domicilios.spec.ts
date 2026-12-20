import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Domicilios } from './domicilios';

describe('Domicilios', () => {
  let component: Domicilios;
  let fixture: ComponentFixture<Domicilios>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Domicilios],
    }).compileComponents();

    fixture = TestBed.createComponent(Domicilios);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
